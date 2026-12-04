import { PipecatClient } from "@pipecat-ai/client-js";
import {
  WebSocketTransport,
  ProtobufFrameSerializer
} from "@pipecat-ai/websocket-transport";

let responseStartTime = null;

const transport = new WebSocketTransport({
  wsUrl: "ws://localhost:8000/ws/voice",
  serializer: new ProtobufFrameSerializer()
});

const client = new PipecatClient({
  transport,
  enableMic: true,
  enableCam: false,

  callbacks: {
  onConnected: () => {
    console.log("Voice agent connected");

    window.CarRentalAgent.setCallState("live");

    window.CarRentalAgent.addActivityEvent({
      title: "Voice connection established",
      detail: "Browser connected to the Pipecat backend",
      status: "success"
    });
  },

  onDisconnected: () => {
    console.log("Voice agent disconnected");
    window.CarRentalAgent.setCallState("ended");
  },

  onError: (error) => {
    console.error("Voice agent error:", error);

    window.CarRentalAgent.addActivityEvent({
      title: "Voice connection error",
      detail: error.message || "An unexpected voice error occurred",
      status: "error"
    });
  },

  onUserInput: (data) => {
    console.log("User input:", data);

    if (data.final && data.text) {
      responseStartTime = performance.now();
      window.CarRentalAgent.addTranscriptMessage({
        sender: "customer",
        text: data.text
      });


      window.CarRentalAgent.setAgentMode("thinking");
    }
  },

  onBotOutput: (data) => {
    console.log("Agent output:", data);
    

    if (data.text) {

      if (responseStartTime !== null) {
        const latency = Math.round(performance.now() - responseStartTime);

        window.CarRentalAgent.updateResponseLatency(latency);

        responseStartTime = null;
      }
      
    }
  },


  onServerMessage: (data) => {
    console.log("Backend message:", data);
    if (data?.type === "booking_update") {
      window.CarRentalAgent.updateBookingDetails(data.booking);
    }

    if (data?.type === "tool_execution") {
      const toolName = data.tool.replaceAll("_", " ");

      window.CarRentalAgent.addActivityEvent({
        title: data.title || `${toolName} ${data.success ? "completed" : "failed"}`,
        detail: data.detail || `Backend tool execution: ${data.tool}`,
        status: data.success ? "success" : "error"
      });
    }

    if (data?.type === "transcript_chunk") {
      if (responseStartTime !== null) {
        const latency = Math.round(performance.now() - responseStartTime);
        window.CarRentalAgent.updateResponseLatency(latency);
        responseStartTime = null;
      }
      window.CarRentalAgent.appendAgentTranscriptChunk(data.text);
    }


    

    

  
  },

  onBotStartedSpeaking: () => {
    window.CarRentalAgent.setAgentMode("speaking");
  },

  onBotStoppedSpeaking: () => {
    window.CarRentalAgent.setAgentMode("listening");
  }
  }
});

window.VoiceClient = {
    connect: () => client.connect(),
    disconnect: () => client.disconnect(),
    getClient: () => client
};