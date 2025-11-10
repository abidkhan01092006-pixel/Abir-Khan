
import React from 'react';
import { ChatMessage as ChatMessageType, MessageRole } from '../types';
import { UserIcon, BotIcon, SourceIcon } from './IconComponents';
import MarkdownRenderer from './MarkdownRenderer';

interface ChatMessageProps {
  message: ChatMessageType;
}

const ChatMessage: React.FC<ChatMessageProps> = ({ message }) => {
  const isUser = message.role === MessageRole.USER;

  return (
    <div className={`flex items-start gap-4 p-4 ${isUser ? '' : 'bg-gray-50'}`}>
      <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${isUser ? 'bg-blue-500 text-white' : 'bg-gray-700 text-white'}`}>
        {isUser ? <UserIcon className="w-5 h-5" /> : <BotIcon className="w-5 h-5" />}
      </div>
      <div className="flex-1">
        <div className="font-bold text-gray-800">{isUser ? 'You' : 'Bangla Expert'}</div>
        <div className="prose prose-sm max-w-none text-gray-700">
          <MarkdownRenderer content={message.content} />
        </div>
        {message.sources && message.sources.length > 0 && (
          <div className="mt-4 border-t pt-3">
            <h4 className="text-xs font-semibold text-gray-600 mb-2 flex items-center gap-2">
              <SourceIcon className="w-4 h-4" />
              Sources from Google Search
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {message.sources.map((source, index) => (
                <a
                  key={index}
                  href={source.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-blue-600 hover:underline bg-blue-50 p-2 rounded-md truncate block"
                  title={source.title}
                >
                  {source.title}
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ChatMessage;
