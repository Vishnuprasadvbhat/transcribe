import pyaudio
from datetime import datetime


# Define audio configuration constants
CHUNK = 1024               # Number of audio frames per buffer chunk
FORMAT = pyaudio.paInt16   # 16-bit resolution
CHANNELS = 1               # Mono audio input
RATE = 44100               # Standard CD-quality sampling rate (Hz)

# Initialize PyAudio object
p = pyaudio.PyAudio()

log_entries = []

try:
    # Open the microphone stream
    stream = p.open(
        format=FORMAT,
        channels=CHANNELS,
        rate=RATE,
        input=True,            # Tells PyAudio we are reading microphone input
        frames_per_buffer=CHUNK
    )

    print("[Mic] Stream active. Speaking into the microphone... (Press Ctrl+C to stop)")
    log_entries.append("[Mic] Stream active. Speaking into the microphone... (Press Ctrl+C to stop)")

    while True:
        # Read raw PCM data chunk from the microphone stream
        # exception_on_overflow=False prevents crashes if CPU processing lags
        data = stream.read(CHUNK, exception_on_overflow=False)
        
        # --- DO REALT-TIME AUDIO PROCESSING HERE ---
        # For example, you can calculate live volume levels:
        volume = max(data)  # Rude calculation on raw byte values
        log_line = f"Streaming data chunk... Relative Volume: {volume}"
        print(log_line, end="\r")
        log_entries.append(log_line)

except KeyboardInterrupt:
    print("\n[Stop] Streaming stopped by user.")
    log_entries.append("[Stop] Streaming stopped by user.")

finally:
    # Clean up and close streams safely to release hardware resources
    if 'stream' in locals():
        stream.stop_stream()
        stream.close()
    p.terminate()

    # Save to a markdown file
    if log_entries:
        # Filter out consecutive duplicate volume prints to keep the markdown clean
        filtered_entries = []
        for entry in log_entries:
            if not filtered_entries or entry != filtered_entries[-1]:
                filtered_entries.append(entry)
        
        output_file = "audio_output.md"
        with open(output_file, "w", encoding="utf-8") as f:
            f.write("# Audio Stream Output Log\n\n")
            f.write(f"**Run Timestamp:** {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n\n")
            f.write("## Terminal Output\n")
            f.write("```\n")
            for entry in filtered_entries:
                f.write(f"{entry}\n")
            f.write("```\n")
        print(f"\n[Saved] Output saved to {output_file}")

