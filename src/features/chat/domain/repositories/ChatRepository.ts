import { Message } from '../entities/Message';

// Contrato - define QUÉ se puede hacer, NO CÓMO
export interface ChatRepository {
    sendMessage(userMessage: string, history: Message[]): Promise<string>;
    transcribeAudio(audioUri: string): Promise<string>;
    
}