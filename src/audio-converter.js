/**
 * Audio Converter for handling mulaw audio format
 * Maqsam uses: mulaw, 8000 Hz, Base64 encoded
 */

class AudioConverter {
  constructor(logger) {
    this.logger = logger;
  }

  /**
   * Convert base64 mulaw audio to Buffer
   * @param {string} base64Audio - Base64 encoded mulaw audio
   * @returns {Buffer} Audio buffer
   */
  base64ToBuffer(base64Audio) {
    return Buffer.from(base64Audio, 'base64');
  }

  /**
   * Convert Buffer to base64 mulaw audio
   * @param {Buffer} buffer - Audio buffer
   * @returns {string} Base64 encoded audio
   */
  bufferToBase64(buffer) {
    return buffer.toString('base64');
  }

  /**
   * Mulaw encoding lookup table
   */
  getMulawEncodingTable() {
    const MULAW_BIAS = 33;
    const MULAW_MAX = 0x1FFF;
    const MULAW_COMPRESSION = 255;

    const table = new Array(256);
    for (let i = 0; i < 256; i++) {
      table[i] = i;
    }
    return table;
  }

  /**
   * Decode mulaw to PCM
   * @param {Buffer} mulawBuffer - Mulaw audio buffer
   * @returns {Buffer} PCM audio buffer
   */
  mulawToPCM(mulawBuffer) {
    const pcmBuffer = Buffer.alloc(mulawBuffer.length * 2); // 16-bit PCM

    for (let i = 0; i < mulawBuffer.length; i++) {
      const mulaw = mulawBuffer[i];
      const sign = (mulaw & 0x80) >> 7;
      const exponent = (mulaw & 0x70) >> 4;
      const mantissa = mulaw & 0x0F;

      let sample = ((mantissa << 3) + 132) << exponent;
      sample -= 132;

      if (sign === 0) {
        sample = -sample;
      }

      pcmBuffer.writeInt16LE(sample, i * 2);
    }

    return pcmBuffer;
  }

  /**
   * Encode PCM to mulaw
   * @param {Buffer} pcmBuffer - PCM audio buffer (16-bit)
   * @returns {Buffer} Mulaw audio buffer
   */
  pcmToMulaw(pcmBuffer) {
    const mulawBuffer = Buffer.alloc(pcmBuffer.length / 2);

    for (let i = 0; i < pcmBuffer.length; i += 2) {
      let sample = pcmBuffer.readInt16LE(i);

      // Get sign
      const sign = (sample < 0) ? 0x80 : 0x00;
      if (sample < 0) sample = -sample;

      // Add bias
      sample += 132;
      if (sample > 0x7FFF) sample = 0x7FFF;

      // Find exponent
      let exponent = 7;
      for (let exp = 0; exp < 8; exp++) {
        if (sample <= (0xFF << exp)) {
          exponent = exp;
          break;
        }
      }

      // Get mantissa
      const mantissa = (sample >> (exponent + 3)) & 0x0F;

      // Combine to mulaw byte
      const mulaw = ~(sign | (exponent << 4) | mantissa);

      mulawBuffer[i / 2] = mulaw & 0xFF;
    }

    return mulawBuffer;
  }

  /**
   * Resample audio (simple implementation)
   * For production, consider using a library like 'node-audio-resample'
   * @param {Buffer} audioBuffer - Input audio buffer
   * @param {number} fromRate - Source sample rate
   * @param {number} toRate - Target sample rate
   * @returns {Buffer} Resampled audio buffer
   */
  resample(audioBuffer, fromRate, toRate) {
    if (fromRate === toRate) {
      return audioBuffer;
    }

    const ratio = fromRate / toRate;
    const newLength = Math.floor(audioBuffer.length / ratio);
    const resampledBuffer = Buffer.alloc(newLength);

    for (let i = 0; i < newLength; i++) {
      const sourceIndex = Math.floor(i * ratio);
      resampledBuffer[i] = audioBuffer[sourceIndex];
    }

    return resampledBuffer;
  }

  /**
   * Validate mulaw audio format
   * @param {string} base64Audio - Base64 encoded audio
   * @returns {boolean} True if valid
   */
  validateMulawAudio(base64Audio) {
    try {
      const buffer = this.base64ToBuffer(base64Audio);
      return buffer.length > 0;
    } catch (error) {
      this.logger.error('Invalid audio format', { error: error.message });
      return false;
    }
  }

  /**
   * Get audio duration in milliseconds
   * @param {number} bufferLength - Audio buffer length in bytes
   * @param {number} sampleRate - Sample rate (default 8000)
   * @returns {number} Duration in milliseconds
   */
  getAudioDuration(bufferLength, sampleRate = 8000) {
    return (bufferLength / sampleRate) * 1000;
  }
}

module.exports = AudioConverter;
