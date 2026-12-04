from google.genai import types
from datetime import date


from backend.app.rag.embeddings import client
from backend.app.rag.retriever import retrieve_relevant_chunks

from backend.app.agent.tools.availability_tool import availability_tool
from backend.app.agent.tools.pricing_tool import pricing_tool
from backend.app.agent.tools.booking_tool import booking_tool
from backend.app.agent.tools.tool_definitions import cruis_tools
from backend.app.agent.conversation import ConversationState

available_functions = {
    "availability_tool": availability_tool,
    "pricing_tool": pricing_tool,
    "booking_tool": booking_tool,
    "save_booking_details": None,
    "confirm_booking": None,
}

def send_streaming_message(chat, message, on_text_chunk=None):
    text_parts = []
    function_calls = []

    for chunk in chat.send_message_stream(message):
        if chunk.text:
            text_parts.append(chunk.text)

            if on_text_chunk:
                on_text_chunk(chunk.text)

        if chunk.function_calls:
            function_calls.extend(chunk.function_calls)

    return "".join(text_parts), function_calls

def answer_customer_question(question, conversation_state=None, on_tool_event=None, on_text_chunk=None,):

    if conversation_state is None:
        conversation_state = ConversationState()

    try:
        relevant_chunks = (
            retrieve_relevant_chunks(question)
            if any(word in question.lower() for word in [
                "policy", "price", "cost", "cancel",
                "refund", "payment", "hours", "location",
                "branch", "insurance", "age", "roadside",
                "model", "models", "car", "cars", "vehicle",
                "fleet", "category", "categories"
            ])
            else []
        )

    except Exception:
        relevant_chunks = []

    context = "\n\n".join(relevant_chunks) if relevant_chunks else (
        "No relevant policy information was found."
    )

    today = date.today()

    system_instruction = f"""
You are a friendly spoken customer support assistant for CRUIS car rental. Today is {today.strftime("%Y-%m-%d")}.

SPEAKING STYLE:
- Reply in 1–2 short, natural spoken sentences with no markdown, bullets, or headings.
- Answer only what is asked; ask at most one follow-up question at a time.
- When listing vehicles, name at most 5 models unless asked for the full list.

POLICIES & DATES:
- Use only the provided policy info and tools; never invent prices, availability, car_ids, or policies. If info is missing, offer human assistance.
- Resolve relative dates (like "tomorrow") or missing years using today's date. Clarify ambiguous dates; never guess.
- Answer general fleet/vehicle questions from policy info without asking for dates.

TOOLS & BOOKING FLOW:
- Call availability_tool immediately once both rental dates (new or previously saved) and a vehicle model/category are known.
- Use pricing_tool to calculate rental prices when required details are available.
- Remember booking details from the conversation as the customer shares them, and call save_booking_details once when all required details are collected right before asking for final confirmation.
- Never ask for a driving license number; only collect full name, email, and phone number.

- Only after the customer agrees to book, ask for missing required booking details one at a time.
- Once all required details are collected, summarize the booking and ask for explicit confirmation.
- Only after explicit confirmation in the next turn, call confirm_booking, then booking_tool once, and confirm success only if it returns true.

CURRENT BOOKING DETAILS:
{conversation_state.booking_details}

MISSING BOOKING DETAILS:
{conversation_state.get_missing_booking_details()}

CRUIS POLICY INFORMATION:
{context}
"""


    chat = client.chats.create(
        model="gemini-3.5-flash-lite",
        config=types.GenerateContentConfig(
            system_instruction=system_instruction,
            temperature=0.2,
            tools=[
                types.Tool(function_declarations=cruis_tools)
            ],
        ),
        history=conversation_state.chat_history,
    )

    try:
        response_text, pending_function_calls = send_streaming_message(
            chat, question, on_text_chunk
        )
    except Exception as error:
        print("GEMINI ERROR:", type(error).__name__, str(error))
        return "I'm sorry, I'm having trouble processing your request right now. Please try again or contact CRUIS support."

    
    
    while pending_function_calls:
        function_responses = []

        for function_call in pending_function_calls:
            function_name = function_call.name
            function_args = dict(function_call.args)
            print("TOOL ARGUMENTS:", function_name, function_args)
            result = {"success": False, "error": "Function was not executed."}

            function_to_call = available_functions.get(function_name)

            if function_name == "save_booking_details":
                try:
                    conversation_state.save_booking_details(**function_args)
                    result = {
                        "success": True,
                        "booking_details": conversation_state.booking_details,
                        "missing_details": conversation_state.get_missing_booking_details()
                    }
                except Exception as error:
                    result = {"error": str(error)}

            
            elif function_name == "confirm_booking":
                confirmed = conversation_state.confirm_booking()

                if confirmed:
                    if on_tool_event:
                        on_tool_event({
                            "type": "tool_execution",
                            "tool": "confirm_booking",
                            "title": "Confirming booking",
                            "detail": "Customer confirmed the reservation",
                            "success": True,
                        })

                    try:
                        booking_details = conversation_state.booking_details.copy()
                        booking_details["car_id"] = int(booking_details["car_id"])
                        booking_details["quantity"] = int(booking_details["quantity"])
                        for extra_key in ("total_price", "model", "category"):
                            booking_details.pop(extra_key, None)

                        print("BOOKING DETAILS SENT TO DATABASE:", booking_details)

                        result = booking_tool(**booking_details)


                        if str(result.get("success")).lower() != "true":
                            raise ValueError(f"Booking was not saved: {result}")

                        print("BOOKING SAVED:", result)

                        if on_tool_event:
                            on_tool_event({
                                "type": "tool_execution",
                                "tool": "booking_tool",
                                "title": "Booking created successfully",
                                "detail": "Reservation saved successfully",
                                "success": True,
                            })

                    except Exception as error:
                        print(f"BOOKING FAILED: {type(error).__name__}: {error}")
                        result = {"success": False, "error": str(error)}

                        if on_tool_event:
                            on_tool_event({
                                "type": "tool_execution",
                                "tool": "booking_tool",
                                "title": "Booking creation failed",
                                "detail": "The reservation could not be saved",
                                "success": False,
                            })

                else:
                    result = {
                        "success": False,
                        "message": "Booking details are incomplete."
                    }

            elif function_to_call is None:
                result = {"error": "Unknown function."}


            
            
            
            elif function_to_call is not None:
                try:
                    result = function_to_call(**function_args)

                    if function_name == "pricing_tool":
                        conversation_state.booking_details["total_price"] = result
                        details = conversation_state.booking_details

                        if on_tool_event:
                            days = (
                                date.fromisoformat(details["end_date"])
                                - date.fromisoformat(details["start_date"])
                            ).days if details.get("start_date") and details.get("end_date") else None

                            on_tool_event({
                                "type": "booking_update",
                                "booking": {
                                    "customerName": details.get("full_name"),
                                    "carCategory": details.get("model") or details.get("category"),
                                    "pickupDate": details.get("start_date"),
                                    "returnDate": details.get("end_date"),
                                    "rentalDuration": (
                                        f"{days} {'day' if days == 1 else 'days'}"
                                        if days is not None else None
                                    ),
                                    "estimatedPrice": result,
                                    "status": "pending",
                                },
                            })

                    if isinstance(result, list):
                        result = {
                            "success": True,
                            "data": result
                        }

                except Exception as error:
                    result = {
                        "success": False,
                        "error": str(error)
                    }

            if on_tool_event and (
                function_to_call is not None
                or function_name == "save_booking_details"
            ):
                on_tool_event({
                    "type": "tool_execution",
                    "tool": function_name,
                    "success": (
                        result.get("success") is not False
                        if isinstance(result, dict)
                        else True
                    ),
                })


            if function_name == "save_booking_details" and result.get("success"):
                details = conversation_state.booking_details

                if on_tool_event:
                    on_tool_event({
                        "type": "booking_update",
                        "booking": {
                            "customerName": details.get("full_name"),
                            "carCategory": details.get("model") or details.get("category"),
                            "pickupDate": details.get("start_date"),
                            "returnDate": details.get("end_date"),
                            "rentalDuration": (
                                f"{(
                                    days := (
                                        date.fromisoformat(details['end_date'])
                                        - date.fromisoformat(details['start_date'])
                                    ).days
                                )} {'day' if days == 1 else 'days'}"
                                if details.get("start_date") and details.get("end_date")
                                else None
                            ),
                            "estimatedPrice": details.get("total_price"),
                            "status": "pending",
                        },
                    })


            function_responses.append(
                types.Part.from_function_response(
                    name=function_name,
                    response={"result": result},
                )
            )

        try:
            response_text, pending_function_calls = send_streaming_message(
                chat, function_responses, on_text_chunk
            )
        except Exception:
            return "I'm sorry, I couldn't complete your request. Please try again or contact CRUIS support."

    conversation_state.chat_history = chat.get_history()

    return response_text