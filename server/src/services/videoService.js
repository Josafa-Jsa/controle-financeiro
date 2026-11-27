// server/src/services/videoService.js
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Localiza o binário do ffmpeg instalado via ffmpeg-static
function getFfmpegPath() {
  try {
    const ffmpegStatic = path.resolve(__dirname, '../../node_modules/ffmpeg-static/ffmpeg.exe');
    if (fs.existsSync(ffmpegStatic)) {
      return ffmpegStatic;
    }
    const ffmpegRoot = path.resolve(__dirname, '../../../node_modules/ffmpeg-static/ffmpeg.exe');
    if (fs.existsSync(ffmpegRoot)) {
      return ffmpegRoot;
    }
  } catch (_) { }
  return 'ffmpeg';
}

/**
 * Detecta se o arquivo é um vídeo com base na extensão
 */
export function isArquivoVideo(filename = '') {
  const ext = path.extname(filename).toLowerCase();
  return ['.mp4', '.mkv', '.avi', '.mov', '.dav', '.webm', '.flv', '.wmv', '.m4v'].includes(ext);
}

/**
 * Analisa o codec de vídeo e áudio do arquivo usando ffmpeg
 */
export function analisarVideo(filePath) {
  return new Promise((resolve) => {
    const ffmpegBin = getFfmpegPath();
    const proc = spawn(ffmpegBin, ['-i', filePath]);

    let stderr = '';
    proc.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    proc.on('close', () => {
      const isHevc = stderr.includes('Video: hevc') || stderr.includes('hev1') || stderr.includes('hvc1');
      const isH264 = stderr.includes('Video: h264') || stderr.includes('avc1');
      const isDav = stderr.includes('Video: dhav');
      const hasAudio = stderr.includes('Audio:');

      let codec = 'Desconhecido';
      if (isHevc) codec = 'H.265 (HEVC)';
      else if (isH264) codec = 'H.264 (AVC)';
      else if (isDav) codec = 'Intelbras DHAV';

      resolve({ isHevc, isH264, isDav, hasAudio, codec, rawInfo: stderr });
    });

    proc.on('error', (err) => {
      console.warn('[videoService] Erro ao invocar ffmpeg para análise:', err.message);
      resolve({ isHevc: false, isH264: false, hasAudio: false, codec: 'Erro', rawInfo: '' });
    });
  });
}

/**
 * Converte qualquer vídeo para MP4 H.264 universal com FastStart e áudio AAC estéreo
 * Garante que qualquer navegador (Chrome, Edge, Firefox, Safari, Mobile) reproduza direto na tela sem VLC
 */
export function converterParaH264Web(inputPath, outputPath, hasAudio = false) {
  return new Promise((resolve, reject) => {
    const ffmpegBin = getFfmpegPath();
    const args = [];

    if (hasAudio) {
      args.push(
        '-i', inputPath,
        '-c:v', 'libx264',
        '-preset', 'veryfast',
        '-crf', '23',
        '-pix_fmt', 'yuv420p',
        '-c:a', 'aac',
        '-b:a', '128k',
        '-movflags', '+faststart',
        '-y',
        outputPath
      );
    } else {
      // Injeta trilha de áudio silenciosa para compatibilidade total com navegadores web
      args.push(
        '-i', inputPath,
        '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100',
        '-c:v', 'libx264',
        '-preset', 'veryfast',
        '-crf', '23',
        '-pix_fmt', 'yuv420p',
        '-c:a', 'aac',
        '-b:a', '96k',
        '-shortest',
        '-movflags', '+faststart',
        '-y',
        outputPath
      );
    }

    const proc = spawn(ffmpegBin, args);
    let stderr = '';

    proc.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    proc.on('close', (code) => {
      if (code === 0 && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 1000) {
        resolve({ success: true, outputPath });
      } else {
        reject(new Error(`Falha na conversão de vídeo (código ${code}): ${stderr.slice(-300)}`));
      }
    });

    proc.on('error', (err) => {
      reject(err);
    });
  });
}

/**
 * Aplica FastStart (-movflags +faststart) e adiciona trilha de áudio AAC silenciosa se não tiver
 */
export function aplicarFastStartComAudio(inputPath, outputPath, hasAudio = false) {
  return new Promise((resolve, reject) => {
    const ffmpegBin = getFfmpegPath();
    const args = [];

    if (hasAudio) {
      args.push(
        '-i', inputPath,
        '-c:v', 'copy',
        '-c:a', 'aac',
        '-movflags', '+faststart',
        '-y',
        outputPath
      );
    } else {
      args.push(
        '-i', inputPath,
        '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100',
        '-c:v', 'copy',
        '-c:a', 'aac',
        '-shortest',
        '-movflags', '+faststart',
        '-y',
        outputPath
      );
    }

    const proc = spawn(ffmpegBin, args);
    let stderr = '';

    proc.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    proc.on('close', (code) => {
      if (code === 0 && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 1000) {
        resolve({ success: true, outputPath });
      } else {
        reject(new Error(`FastStart remux falhou com código ${code}: ${stderr.slice(-200)}`));
      }
    });

    proc.on('error', (err) => reject(err));
  });
}

/**
 * Otimiza um arquivo de vídeo recém enviado para garantir compatibilidade web imediata
 */
export async function otimizarVideoParaWeb(filePath) {
  if (!fs.existsSync(filePath)) return false;

  try {
    const info = await analisarVideo(filePath);

    // Se for H.265 (HEVC), DHAV ou formato não-H264
    if (info.isHevc || info.isDav || !info.isH264) {
      console.log(`[videoService] 📹 Vídeo detectado com codec ${info.codec}. Convertendo para H.264 Web...`);
      const tempOutput = `${filePath}_web_h264.mp4`;
      await converterParaH264Web(filePath, tempOutput, info.hasAudio);

      if (fs.existsSync(tempOutput) && fs.statSync(tempOutput).size > 1000) {
        fs.unlinkSync(filePath);
        fs.renameSync(tempOutput, filePath);
        console.log(`[videoService] ✅ Vídeo convertido com sucesso para H.264 Web: ${path.basename(filePath)}`);
        return true;
      }
    } else {
      // Já é H.264: garante FastStart e áudio AAC estéreo para reprodução instantânea
      const tempOutput = `${filePath}_faststart.mp4`;
      try {
        await aplicarFastStartComAudio(filePath, tempOutput, info.hasAudio);
        if (fs.existsSync(tempOutput) && fs.statSync(tempOutput).size > 1000) {
          fs.unlinkSync(filePath);
          fs.renameSync(tempOutput, filePath);
          console.log(`[videoService] ✅ FastStart e compatibilidade web aplicados com sucesso: ${path.basename(filePath)}`);
          return true;
        }
      } catch (err) {
        console.warn(`[videoService] Aviso no FastStart: ${err.message}`);
        if (fs.existsSync(tempOutput)) fs.unlinkSync(tempOutput);
      }
      console.log(`[videoService] ℹ️ Vídeo H.264 verificado: ${path.basename(filePath)}`);
    }
  } catch (err) {
    console.error('[videoService] Erro ao otimizar vídeo:', err.message);
  }
  return false;
}

/**
 * Gera ou recupera uma versão da mídia no formato MP4 com legenda
 * "Prevenção de Perdas e Roubos - JSA Soluções Tecnológicas" estampada no canto inferior direito.
 * Suporta vídeos e imagens (imagens são exportadas como vídeo MP4 com a legenda).
 */
export async function gerarVideoComMarcaDaguaJSA(inputPath, outputPath) {
  if (!fs.existsSync(inputPath)) {
    throw new Error('Arquivo de origem não encontrado.');
  }

  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  // Se já existe no cache e tem tamanho válido, reaproveita imediatamente
  if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 2000) {
    return outputPath;
  }

  const ffmpegBin = getFfmpegPath();

  // Configura fonte do Windows se disponível para renderização perfeita de acentos
  let fontParam = '';
  const winArial = 'C:/Windows/Fonts/arial.ttf';
  if (fs.existsSync(winArial)) {
    fontParam = "fontfile='C\\:/Windows/Fonts/arial.ttf':";
  }

  // Filtro drawtext com legenda "Prevenção de Perdas e Roubos - JSA Soluções Tecnológicas" estampada ao lado direito (inferior direito)
  const vf = `drawtext=${fontParam}text='Prevenção de Perdas e Roubos - JSA Soluções Tecnológicas':x=w-tw-18:y=h-th-18:fontsize=16:fontcolor=white@0.95:shadowcolor=black@0.85:shadowx=2:shadowy=2:box=1:boxcolor=black@0.45:boxborderw=6`;

  const ext = path.extname(inputPath).toLowerCase();
  const isImage = ['.jpg', '.jpeg', '.png', '.webp', '.bmp'].includes(ext);

  if (isImage) {
    return new Promise((resolve, reject) => {
      const args = [
        '-loop', '1',
        '-i', inputPath,
        '-t', '5',
        '-vf', `scale=trunc(iw/2)*2:trunc(ih/2)*2,${vf}`,
        '-c:v', 'libx264',
        '-preset', 'veryfast',
        '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart',
        '-y', outputPath,
      ];

      const proc = spawn(ffmpegBin, args);
      let stderr = '';
      proc.stderr.on('data', (d) => { stderr += d.toString(); });
      proc.on('close', (code) => {
        if (code === 0 && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 1000) {
          console.log(`[videoService] ✅ Imagem convertida para MP4 com legenda: ${path.basename(outputPath)}`);
          resolve(outputPath);
        } else {
          reject(new Error(`Falha ao exportar imagem para MP4: ${stderr.slice(-250)}`));
        }
      });
      proc.on('error', (err) => reject(err));
    });
  }

  const info = await analisarVideo(inputPath);

  return new Promise((resolve, reject) => {
    const args = [
      '-i', inputPath,
      '-vf', vf,
      '-c:v', 'libx264',
      '-preset', 'veryfast',
      '-crf', '22',
      '-pix_fmt', 'yuv420p',
    ];

    if (info.hasAudio) {
      args.push('-c:a', 'aac', '-b:a', '128k');
    } else {
      args.push('-an');
    }

    args.push('-movflags', '+faststart', '-y', outputPath);

    const proc = spawn(ffmpegBin, args);
    let stderr = '';

    proc.stderr.on('data', (d) => {
      stderr += d.toString();
    });

    proc.on('close', (code) => {
      if (code === 0 && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 1000) {
        console.log(`[videoService] ✅ Vídeo MP4 com legenda JSA gerado com sucesso: ${path.basename(outputPath)}`);
        resolve(outputPath);
      } else {
        console.warn(`[videoService] Aviso ao estampar legenda (código ${code}): ${stderr.slice(-250)}`);
        // Fallback: se o filtro falhar, copia garantindo formato MP4
        try {
          fs.copyFileSync(inputPath, outputPath);
          resolve(outputPath);
        } catch (copyErr) {
          reject(new Error(`Falha ao gerar MP4: ${stderr.slice(-250)}`));
        }
      }
    });

    proc.on('error', (err) => {
      console.warn('[videoService] Erro ao invocar ffmpeg:', err.message);
      try {
        fs.copyFileSync(inputPath, outputPath);
        resolve(outputPath);
      } catch (copyErr) {
        reject(err);
      }
    });
  });
}
