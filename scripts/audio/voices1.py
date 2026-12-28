"""Draft lines of the first shift and of the film, made to sound as they are heard: through a loudspeaker, a telephone, a car radio, a tape, or in his own head.
python scripts/audio/voices1.py <folder with voice-<role>/*.wav> -> public/assets/loop/audio/voice/*.mp3"""
import glob,os,re,subprocess,sys
OUT='public/assets/loop/audio/voice';os.makedirs(OUT,exist_ok=True)
HISS="[1:a]volume=0.010,highpass=f=900,lowpass=f=5200[h];"
def way(n):
    # a small hall is made of late, dull copies of the voice itself
    if n.startswith('v_pa_'):return "highpass=f=400,lowpass=f=4000,acompressor=threshold=-20dB:ratio=5:makeup=4,aecho=0.85:0.75:90|170|290|460|700:0.42|0.33|0.24|0.15|0.08,lowpass=f=4200"
    if n.startswith(('v_call','v_hint')):return "highpass=f=300,lowpass=f=3400,acompressor=threshold=-24dB:ratio=6:makeup=5"
    if n=='v_tr_04_radio':return "highpass=f=350,lowpass=f=3000,acompressor=threshold=-22dB:ratio=6:makeup=5,tremolo=f=7:d=0.35"
    if n=='v_tr_01_tape':return "highpass=f=180,lowpass=f=5200,vibrato=f=0.9:d=0.06"
    return "highpass=f=90,acompressor=threshold=-22dB:ratio=3:makeup=2"
only=sys.argv[2:]
for f in sorted(glob.glob(sys.argv[1]+'/voice-*/v_*.wav')):
    n=os.path.basename(f)[:-4]
    if only and n not in only:continue
    # the silence round the line goes, a little stays behind it for the hall
    flt="silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,apad=pad_dur=1.1,"+way(n)+",loudnorm=I=-18:TP=-2:LRA=7,aresample=44100"
    subprocess.run(['ffmpeg','-v','error','-y','-i',f,'-af',flt,'-ac','1','-ar','44100','-b:a','64k',f'{OUT}/{n}.mp3'],check=True)
    d=subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f'{OUT}/{n}.mp3'],capture_output=True,text=True).stdout.strip();print(n,d,os.path.getsize(f'{OUT}/{n}.mp3')//1024,'KB')
