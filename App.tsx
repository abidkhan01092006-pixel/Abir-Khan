
import React, { useState } from 'react';
import { BotIcon, BrainIcon, ImageIcon, MicIcon, VideoIcon } from './components/IconComponents';
import Chat from './components/Chat';
import ImageStudio from './components/ImageStudio';
import VideoStudio from './components/VideoStudio';
import LiveConversation from './components/LiveConversation';
import { SYSTEM_INSTRUCTION, THINKING_SYSTEM_INSTRUCTION } from './constants';

type TabName = 'chat' | 'thinking' | 'image' | 'video' | 'live';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabName>('chat');

  const tabs: { id: TabName; name: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'chat', name: 'Bangla Expert', icon: BotIcon },
    { id: 'thinking', name: 'Complex Query', icon: BrainIcon },
    { id: 'image', name: 'Image Studio', icon: ImageIcon },
    { id: 'video', name: 'Video Studio', icon: VideoIcon },
    { id: 'live', name: 'Live Conversation', icon: MicIcon },
  ];

  const renderTabContent = () => {
    switch (activeTab) {
      case 'chat':
        return <Chat
          key="chat"
          systemInstruction={SYSTEM_INSTRUCTION}
          model="gemini-2.5-flash"
          tools={[{ googleSearch: {} }]}
          initialMessage="আসসালামু আলাইকুম! আমি আপনার বাংলা দ্বিতীয় পত্রের শিক্ষক। পাঠ্যবইয়ের যেকোনো প্রশ্ন করতে পারো, আমি উত্তর দেওয়ার চেষ্টা করব।"
          header="Bangla Grammar & Literature Expert"
          subHeader="NCTB Class 9-10 | Smart Google Search Enabled"
        />;
      case 'thinking':
        return <Chat
          key="thinking"
          systemInstruction={THINKING_SYSTEM_INSTRUCTION}
          model="gemini-2.5-pro"
          thinkingBudget={32768}
          initialMessage="I am ready to handle your most complex queries with advanced thinking and deep reasoning."
          header="Complex Query Mode"
          subHeader="Powered by Gemini 2.5 Pro with Thinking"
        />;
      case 'image':
        return <ImageStudio />;
      case 'video':
        return <VideoStudio />;
      case 'live':
        return <LiveConversation />;
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col h-screen bg-gray-100 font-sans">
      <header className="bg-white border-b shadow-sm sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex justify-center items-center py-2 border-b">
             <h1 className="text-2xl font-bold text-gray-800">AI Multimedia and Chat Suite</h1>
          </div>
          <nav className="flex items-center justify-center -mb-px space-x-4 sm:space-x-8" aria-label="Tabs">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`
                  ${activeTab === tab.id
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }
                  group inline-flex items-center justify-center p-3 border-b-2 font-medium text-sm transition-colors duration-200 focus:outline-none
                `}
                aria-current={activeTab === tab.id ? 'page' : undefined}
              >
                <tab.icon className="-ml-0.5 mr-2 h-5 w-5" />
                <span className="hidden sm:inline">{tab.name}</span>
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto">
        {renderTabContent()}
      </main>
    </div>
  );
};

export default App;
