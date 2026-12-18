"""Create a local OCR or timestamped transcript companion for a Protostar import."""
import argparse
from pathlib import Path
import subprocess
import sys
import tempfile


def prepare(source, model):
    if not source.is_file() or not 0 < source.stat().st_size <= 32 * 1024 ** 2:
        raise ValueError("Choose a regular source file of 1 byte to 32 MiB.")
    ext = source.suffix.lower()
    image = ext in {".png", ".jpg", ".jpeg", ".webp", ".tiff"}
    media = ext in {".mp3", ".wav", ".m4a", ".ogg", ".mp4", ".mov", ".webm"}
    if not image and not media and ext != ".pdf":
        raise ValueError("Expected an image, PDF, audio or video file.")
    if media and (model is None or not model.is_file()):
        raise ValueError("Supply --model pointing to an installed whisper.cpp model.")
    destination = source.with_name(source.name + (".vtt" if media else ".txt"))
    if destination.exists():
        raise FileExistsError(f"Companion already exists: {destination}")
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        if media:
            audio = folder / "audio.wav"
            subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-i", str(source),
                            "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", str(audio)], check=True)
            subprocess.run(["whisper-cli", "-m", str(model.resolve()), "-f", str(audio),
                            "-ovtt", "-of", str(folder / "transcript")], check=True)
            result = (folder / "transcript.vtt").read_bytes()
        else:
            images = [source]
            if ext == ".pdf":
                subprocess.run(["pdftoppm", "-r", "160", "-png", str(source), str(folder / "page")], check=True)
                images = sorted(folder.glob("page-*.png"), key=lambda p: int(p.stem.split("-")[-1]))
            pages = [subprocess.run(["tesseract", str(page), "stdout"], check=True,
                                    stdout=subprocess.PIPE).stdout.strip() for page in images]
            result = b"\f".join(pages)
    if not result.strip() or len(result) > 1024 ** 2:
        raise ValueError("No usable transcript, or transcript exceeds the 1 MiB import limit.")
    result.decode("utf-8")
    with destination.open("xb") as stream:
        stream.write(result)
    return destination


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("--model", type=Path, help="Installed whisper.cpp model for recordings")
    args = parser.parse_args()
    try:
        print(prepare(args.source.resolve(), args.model))
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        sys.exit(str(error))
