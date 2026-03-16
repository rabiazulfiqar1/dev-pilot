import { useEffect, useRef } from "react";

export default function VoiceWaveVisualizer({
  isActive,
  color = "indigo",
  height = 60,
}) {
  const canvasRef = useRef(null);
  const animationRef = useRef(null);
  const waveDataRef = useRef(Array(40).fill(0.5));
  const timeRef = useRef(0);

  const colorMap = {
    indigo: { r: 99, g: 102, b: 241 },
    emerald: { r: 16, g: 185, b: 129 },
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const animate = () => {
      const rect = canvas.getBoundingClientRect();
      const width = rect.width;
      const canvasHeight = height;

      canvas.width = width;
      canvas.height = canvasHeight;
      ctx.clearRect(0, 0, width, canvasHeight);

      if (isActive) {
        timeRef.current += 0.05;
        for (let i = 0; i < waveDataRef.current.length; i++) {
          const baseWave =
            Math.sin(
              (i / waveDataRef.current.length) * Math.PI * 2 + timeRef.current,
            ) *
              0.3 +
            0.5;
          const randomNoise = Math.random() * 0.2;
          const targetValue = baseWave + randomNoise;
          waveDataRef.current[i] =
            waveDataRef.current[i] * 0.7 + targetValue * 0.3;
        }
      } else {
        for (let i = 0; i < waveDataRef.current.length; i++) {
          waveDataRef.current[i] = waveDataRef.current[i] * 0.9 + 0.5 * 0.1;
        }
      }

      const c = colorMap[color] || colorMap.indigo;
      ctx.strokeStyle = `rgba(${c.r}, ${c.g}, ${c.b}, 0.6)`;
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      ctx.beginPath();
      for (let i = 0; i < waveDataRef.current.length; i++) {
        const x = (i / (waveDataRef.current.length - 1)) * width;
        const y =
          canvasHeight / 2 -
          (waveDataRef.current[i] - 0.5) * canvasHeight * 0.8;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      const gradient = ctx.createLinearGradient(0, 0, 0, canvasHeight);
      gradient.addColorStop(0, `rgba(${c.r}, ${c.g}, ${c.b}, 0.1)`);
      gradient.addColorStop(0.5, `rgba(${c.r}, ${c.g}, ${c.b}, 0.05)`);
      gradient.addColorStop(1, `rgba(${c.r}, ${c.g}, ${c.b}, 0)`);
      ctx.fillStyle = gradient;
      ctx.lineTo(width, canvasHeight);
      ctx.lineTo(0, canvasHeight);
      ctx.closePath();
      ctx.fill();

      animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [isActive, color, height]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full rounded-lg"
      style={{ height: `${height}px` }}
    />
  );
}
