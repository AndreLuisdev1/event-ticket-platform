import { useEffect, useRef, useState } from 'react';
import Button from '@mui/material/Button';
import QrCodeScannerIcon from '@mui/icons-material/QrCodeScanner';

export default function CameraScanner({ onScan }: { onScan: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const frame = useRef(0);
  const generation = useRef(0);
  const [active, setActive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  function stop() {
    generation.current += 1;
    cancelAnimationFrame(frame.current);
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
    setActive(false);
    setStarting(false);
  }

  useEffect(() => () => {
    generation.current += 1;
    cancelAnimationFrame(frame.current);
    stream.current?.getTracks().forEach((track) => track.stop());
  }, []);

  async function start() {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Câmera indisponível neste navegador. Use o código manual.');
      return;
    }
    const current = ++generation.current;
    setStarting(true);
    try {
      const { default: jsQR } = await import('jsqr');
      if (current !== generation.current) return;
      const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      if (current !== generation.current || !video.current) {
        media.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = media;
      video.current.srcObject = media;
      await video.current.play();
      if (current !== generation.current) return;
      setActive(true);
      setStarting(false);
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) throw new Error('Canvas indisponível');
      const scan = () => {
        if (current !== generation.current || !video.current) return;
        const source = video.current;
        if (source.readyState >= 2 && source.videoWidth && source.videoHeight) {
          canvas.width = source.videoWidth;
          canvas.height = source.videoHeight;
          context.drawImage(source, 0, 0, canvas.width, canvas.height);
          const image = context.getImageData(0, 0, canvas.width, canvas.height);
          const result = jsQR(image.data, image.width, image.height);
          if (result?.data) {
            stop();
            onScan(result.data);
            return;
          }
        }
        frame.current = requestAnimationFrame(scan);
      };
      frame.current = requestAnimationFrame(scan);
    } catch {
      if (current === generation.current) {
        stop();
        setError('Não foi possível acessar a câmera. Verifique a permissão ou use o código manual.');
      }
    }
  }

  return (
    <>
      <div className="scanner-viewport">
        <video ref={video} className="scanner-video" hidden={!active} muted playsInline aria-label="Imagem da câmera" />
        {!active && <div className="scanner-off-placeholder"><QrCodeScannerIcon /><span>Câmera desligada</span></div>}
      </div>
      <div className="scanner-controls">
        <Button variant="outlined" className="btn-camera-toggle" onClick={active || starting ? stop : () => void start()}>
          {starting ? 'Cancelar' : active ? 'Desligar câmera' : 'Ativar câmera'}
        </Button>
      </div>
      {error && <p role="alert" className="scanner-error">{error}</p>}
    </>
  );
}
