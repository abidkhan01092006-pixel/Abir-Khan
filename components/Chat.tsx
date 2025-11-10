
import React, { useState, useEffect, useRef } from 'react';
import { ChatMessage as ChatMessageType, MessageRole } from '../types';
import ChatMessage from './ChatMessage';
import ChatInput from './ChatInput';
import { BotIcon } from './IconComponents';
import LoadingSpinner from './LoadingSpinner';
import { runChatQuery } from '../services/geminiService';

interface ChatProps {
    systemInstruction: string;
    model: string;
    tools?: any[];
    thinkingBudget?: number;
    initialMessage: string;
    header: string;
    subHeader: string;
}

const Chat: React.FC<ChatProps> = ({ systemInstruction, model, tools, thinkingBudget, initialMessage, header, subHeader }) => {
  const [messages, setMessages] = useState<ChatMessageType[]>([
    {
      role: MessageRole.MODEL,
      content: initialMessage,
    },
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const handleSendMessage = async (input: string) => {
    const userMessage: ChatMessageType = {
      role: MessageRole.USER,
      content: input,
    };
    setMessages((prevMessages) => [...prevMessages, userMessage]);
    setIsLoading(true);

    try {
      const { text, sources } = await runChatQuery(input, systemInstruction, model, tools, thinkingBudget);
      const modelMessage: ChatMessageType = {
        role: MessageRole.MODEL,
        content: text,
        sources: sources,
      };
      setMessages((prevMessages) => [...prevMessages, modelMessage]);
    } catch (error) {
      const errorMessage: ChatMessageType = {
        role: MessageRole.MODEL,
        content: "Sorry, an error occurred. Please try again.",
      };
      setMessages((prevMessages) => [...prevMessages, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-gray-100">
        <div className="bg-white border-b p-4 shadow-sm">
            <div className="max-w-4xl mx-auto flex items-center gap-3">
            <BotIcon className="w-8 h-8 text-gray-700" />
            <div>
                <h1 className="text-xl font-bold text-gray-800">{header}</h1>
                <p className="text-sm text-gray-500">{subHeader}</p>
            </div>
            </div>
        </div>

        <div className="flex-1 overflow-y-auto">
            <div className="max-w-4xl mx-auto">
            {messages.map((msg, index) => (
                <ChatMessage key={index} message={msg} />
            ))}
            {isLoading &&
                <div className="flex items-start gap-4 p-4 bg-gray-50">
                    <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center bg-gray-700 text-white">
                        <BotIcon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 pt-2">
                        <LoadingSpinner />
                    </div>
                </div>
            }
            <div ref={messagesEndRef} />
            </div>
        </div>

        <div className="sticky bottom-0">
            <ChatInput onSendMessage={handleSendMessage} isLoading={isLoading} />
        </div>
    </div>
  );
};

export default Chat;
