
from fastapi import APIRouter, WebSocket

from pipecat.turns.user_stop import SpeechTimeoutUserTurnStopStrategy
from pipecat.turns.user_turn_strategies import UserTurnStrategies
from pipecat.turns.user_turn_processor import UserTurnProcessor

from pipecat.pipeline.pipeline import Pipeline
from pipecat.pipeline.worker import PipelineWorker
from pipecat.workers.runner import WorkerRunner

from pipecat.serializers.protobuf import ProtobufFrameSerializer
from pipecat.transports.websocket.fastapi import (
    FastAPIWebsocketTransport,
    FastAPIWebsocketParams,
)

from backend.app.pipeline.vad import create_vad_processor
from backend.app.pipeline.asr import create_stt_service
from backend.app.pipeline.transcription import TranscriptionBuffer
from backend.app.pipeline.tts import tts
from backend.app.pipeline.audio_gate import (
    AudioState,
    MicrophoneGate,
    BotSpeakingMonitor,
)

router = APIRouter()


@router.websocket("/ws/voice")
async def voice_websocket(websocket: WebSocket):

    await websocket.accept()

    transport = FastAPIWebsocketTransport(
        websocket=websocket,
        params=FastAPIWebsocketParams(
            audio_in_enabled=True,
            audio_out_enabled=True,
            add_wav_header=False,
            serializer=ProtobufFrameSerializer(),
        ),
    )

    audio_state = AudioState()

    pipeline = Pipeline([
        transport.input(),

        MicrophoneGate(audio_state),

        create_vad_processor(),
        create_stt_service(),
        UserTurnProcessor(
            user_turn_strategies=UserTurnStrategies(
                stop=[
                    SpeechTimeoutUserTurnStopStrategy(
                        user_speech_timeout=0.25,
                        wait_for_transcript=True,
                    )
                ]
            )
        ),

        TranscriptionBuffer(),
        tts,

        BotSpeakingMonitor(audio_state),

        transport.output(),
    ])

    worker = PipelineWorker(pipeline,start_timeout_secs=60)
    runner = WorkerRunner(handle_sigint=False)

    await runner.add_workers(worker)

    @transport.event_handler("on_client_disconnected")
    async def on_client_disconnected(transport, websocket):
        print("Browser client disconnected.")
        await runner.cancel()

    await runner.run()
