import { ChatRepository } from '../repositories/ChatRepository';

export class TranscribeAudioUseCase {
  constructor(private readonly chatRepository: ChatRepository) {}

  async execute(audioUri: string): Promise<string> {
    if (!audioUri.trim()) {
      throw new Error('El audio no puede estar vacío');
    }

    return this.chatRepository.transcribeAudio(audioUri);
  }
}