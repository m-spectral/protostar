import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from tools.prepare_source import prepare


class CompanionPreparation(unittest.TestCase):
    def test_pdf_page_order_and_no_overwrite(self):
        def local_tool(args, **kwargs):
            if args[0] == 'pdftoppm':
                for page in (2, 10, 1):
                    Path(f"{args[-1]}-{page}.png").touch()
            return subprocess.CompletedProcess(args, 0, Path(args[1]).stem.encode())

        with tempfile.TemporaryDirectory() as tmp, patch('tools.prepare_source.subprocess.run', local_tool):
            source = Path(tmp) / 'sample.pdf'
            source.write_bytes(b'synthetic source')
            self.assertEqual(prepare(source, None).read_bytes(), b'page-1\fpage-2\fpage-10')
            with self.assertRaises(FileExistsError):
                prepare(source, None)

    def test_failed_transcription_leaves_original_and_no_partial_companion(self):
        with tempfile.TemporaryDirectory() as tmp:
            source, model = Path(tmp) / 'meeting.wav', Path(tmp) / 'model.bin'
            source.write_bytes(b'synthetic recording')
            model.touch()
            with patch('tools.prepare_source.subprocess.run', side_effect=FileNotFoundError('ffmpeg')):
                with self.assertRaises(FileNotFoundError):
                    prepare(source, model)
            self.assertEqual(source.read_bytes(), b'synthetic recording')
            self.assertFalse((Path(tmp) / 'meeting.wav.vtt').exists())
