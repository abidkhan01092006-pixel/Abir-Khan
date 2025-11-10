import React, { Fragment } from 'react';

interface MarkdownRendererProps {
  content: string;
}

const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content }) => {
  const renderLine = (line: string) => {
    // Bold: **text**
    const boldRegex = /\*\*(.*?)\*\*/g;
    line = line.replace(boldRegex, '<strong>$1</strong>');
    return <span dangerouslySetInnerHTML={{ __html: line }} />;
  };

  const lines = content.split('\n');
  // FIX: Replaced JSX.Element with React.ReactElement to resolve "Cannot find namespace 'JSX'" error.
  const elements: React.ReactElement[] = [];
  let listItems: string[] = [];

  const flushList = () => {
    if (listItems.length > 0) {
      elements.push(
        <ul key={`ul-${elements.length}`} className="list-disc list-inside space-y-1 my-2 pl-4">
          {listItems.map((item, index) => (
            <li key={index}>{renderLine(item)}</li>
          ))}
        </ul>
      );
      listItems = [];
    }
  };

  lines.forEach((line, index) => {
    const trimmedLine = line.trim();
    // List item: * item or - item
    if (trimmedLine.startsWith('* ') || trimmedLine.startsWith('- ')) {
      listItems.push(trimmedLine.substring(2));
    } else {
      flushList();
      if (trimmedLine) {
        elements.push(<p key={index} className="my-2">{renderLine(line)}</p>);
      }
    }
  });

  flushList(); // Add any remaining list items

  return <>{elements.map((el, i) => <Fragment key={i}>{el}</Fragment>)}</>;
};

export default MarkdownRenderer;