#!/usr/bin/env bash
# اختبار محلي لخط بث اللعبة: سيرفر + شاشة افتراضية + كروم + التقاط ffmpeg
set -u
cd ~/workspace/gift-madness-live
mkdir -p data/stream
export PORT=8080
# سيرفر اللعبة إن لم يكن يعمل
if ! curl -s -o /dev/null http://127.0.0.1:8080/api/state; then
  nohup node server/index.js > data/stream/server.log 2>&1 &
  echo $! > data/stream/server.pid
  sleep 2
fi
curl -s http://127.0.0.1:8080/api/state | head -c 200; echo
# شاشة افتراضية عمودية
if ! xdpyinfo -display :99 >/dev/null 2>&1; then
  Xvfb :99 -screen 0 720x1280x24 > data/stream/xvfb.log 2>&1 &
  echo $! > data/stream/xvfb.pid
  sleep 1
fi
export DISPLAY=:99
# كروم بملء الشاشة على صفحة البث
if ! pgrep -f "gift-chrome-profile" >/dev/null; then
  nohup /opt/meta-chromium/chrome --no-sandbox --disable-dev-shm-usage \
    --use-gl=swiftshader --enable-unsafe-swiftshader \
    --user-data-dir=$HOME/workspace/gift-madness-live/data/stream/gift-chrome-profile \
    --kiosk --window-size=720,1280 --window-position=0,0 \
    --autoplay-policy=no-user-gesture-required --mute-audio \
    "http://127.0.0.1:8080/live?obs=1" > data/stream/chrome.log 2>&1 &
  echo $! > data/stream/chrome.pid
  sleep 6
fi
# بدء جولة وحدث تجريبي لنتأكد أن الصورة حية
curl -s -X POST http://127.0.0.1:8080/api/control -H 'Content-Type: application/json' -d '{"action":"restart"}'; echo
sleep 1
curl -s -X POST http://127.0.0.1:8080/api/demo -H 'Content-Type: application/json' -d '{"scenario":"rose20"}'; echo
# التقاط 12 ثانية فيديو + صوت صامت
ffmpeg -y -f x11grab -video_size 720x1280 -framerate 30 -i :99 \
  -f lavfi -i anullsrc=channel_layout=stereo:sample_rate=44100 \
  -t 12 -c:v libx264 -preset veryfast -pix_fmt yuv420p -b:v 2500k -maxrate 2500k -bufsize 5000k \
  -g 60 -c:a aac -b:a 128k -shortest data/stream/capture-test.mp4 2> data/stream/ffmpeg-test.log
echo "ffmpeg exit: $?"
ls -la data/stream/capture-test.mp4
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate -show_entries format=duration,size -of default=noprint_wrappers=1 data/stream/capture-test.mp4
ffmpeg -y -i data/stream/capture-test.mp4 -ss 8 -frames:v 1 data/stream/capture-frame.png 2>/dev/null
ls -la data/stream/capture-frame.png
