export function videoType(){
  if(!globalThis.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)return '';
  return ['video/webm;codecs=vp8,opus','video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/webm','video/mp4']
    .find(m=>MediaRecorder.isTypeSupported?.(m))||'';
}
