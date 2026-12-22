#!/usr/bin/env python3
"""TTS عربي مصري مجاني للمذيع: edge-tts (ar-EG-ShakirNeural) أولًا، ثم gTTS بديلًا.
الاستخدام: python3 server/tts.py "النص" output.mp3
على GitHub Actions runner: pip install edge-tts gTTS (لا بروكسي هناك فيعمل edge-tts مباشرة).
محليًا خلف بروكسي قد يفشل WebSocket الخاص بـedge-tts، فيقع الاختيار على gTTS تلقائيًا.
"""
import asyncio
import os
import ssl
import sys

VOICE = os.environ.get("HOST_VOICE", "ar-EG-ShakirNeural")


async def edge_tts_save(text: str, out: str) -> None:
    import edge_tts
    # احترام شهادة CA الخاصة بالبيئة إن وُجدت (بروكسي محلي)
    ca = os.environ.get("SSL_CERT_FILE")
    if ca and os.path.exists(ca):
        try:
            from edge_tts import network
            import edge_tts.communicate as comm_mod
            ctx = ssl.create_default_context(cafile=ca)
            network.SSL_CTX = ctx
            comm_mod.SSL_CTX = ctx
        except Exception:
            pass
    proxy = os.environ.get("https_proxy") or os.environ.get("HTTPS_PROXY")
    comm = edge_tts.Communicate(text, VOICE, rate="+8%", pitch="+2Hz", proxy=proxy)
    await comm.save(out)


def gtts_save(text: str, out: str) -> None:
    from gtts import gTTS
    gTTS(text, lang="ar", tld="com.eg").save(out)


def main() -> int:
    if len(sys.argv) < 3:
        print("usage: tts.py <text> <out.mp3>", file=sys.stderr)
        return 2
    text, out = sys.argv[1], sys.argv[2]
    tmp = out + ".tmp.mp3"
    errors = []
    for name, fn in (("edge-tts", lambda: asyncio.run(edge_tts_save(text, tmp))),
                     ("gTTS", lambda: gtts_save(text, tmp))):
        try:
            fn()
            if os.path.exists(tmp) and os.path.getsize(tmp) > 1000:
                os.replace(tmp, out)
                print(name)
                return 0
            errors.append(f"{name}: empty output")
        except Exception as e:  # noqa: BLE001 - أي فشل يعني تجربة البديل
            errors.append(f"{name}: {type(e).__name__}: {e}")
    print(" | ".join(errors), file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
