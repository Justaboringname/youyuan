import {spawnSync} from 'node:child_process'
import {existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const path=f=>fileURLToPath(new URL(f,import.meta.url))
const source=path('../work/film/replay.mjpeg')
const haveSource=existsSync(source)
const master=path('../work/youyuan-1080p60.mp4')
const input=haveSource?['-framerate','60','-f','mjpeg','-i',source,'-i',master,'-map','0:v','-map','1:a','-vf','scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p']:['-i',master]
const res=spawnSync('ffmpeg',['-nostdin','-loglevel','error','-y',...input,'-c:v','libx264','-preset','medium','-b:v','7300k','-maxrate','10M','-bufsize','16M','-pix_fmt','yuv420p','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-c:a','copy','-movflags','+faststart','-metadata','title=游园 · 姑苏夜游',path('../work/youyuan-share.mp4')],{stdio:'inherit'})
if(res.status!==0)throw Error('Encoder failed')
