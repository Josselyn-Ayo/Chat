import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Message } from '../../domain/entities/Message';

interface Props { message: Message; }

type MarkdownBlock =
  | { type: 'paragraph'; content: string }
  | { type: 'heading'; content: string; level: 1 | 2 | 3 }
  | { type: 'quote'; content: string }
  | { type: 'unorderedItem'; content: string }
  | { type: 'orderedItem'; content: string; index: number }
  | { type: 'code'; content: string };

const parseMarkdownBlocks = (content: string): MarkdownBlock[] => {
  const blocks: MarkdownBlock[] = [];
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const paragraphLines: string[] = [];
  let codeLines: string[] = [];
  let inCodeBlock = false;

  const flushParagraph = () => {
    const paragraph = paragraphLines.join(' ').trim();
    if (paragraph) {
      blocks.push({ type: 'paragraph', content: paragraph });
    }
    paragraphLines.length = 0;
  };

  for (const line of lines) {
    const trimmedLine = line.trimEnd();

    if (trimmedLine.startsWith('```')) {
      if (inCodeBlock) {
        blocks.push({ type: 'code', content: codeLines.join('\n') });
        codeLines = [];
        inCodeBlock = false;
      } else {
        flushParagraph();
        inCodeBlock = true;
      }

      continue;
    }

    if (inCodeBlock) {
      codeLines.push(line);
      continue;
    }

    if (!trimmedLine.trim()) {
      flushParagraph();
      continue;
    }

    const headingMatch = trimmedLine.match(/^(#{1,3})\s+(.*)$/);
    if (headingMatch) {
      flushParagraph();
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length as 1 | 2 | 3,
        content: headingMatch[2].trim(),
      });
      continue;
    }

    const quoteMatch = trimmedLine.match(/^>\s+(.*)$/);
    if (quoteMatch) {
      flushParagraph();
      blocks.push({ type: 'quote', content: quoteMatch[1].trim() });
      continue;
    }

    const orderedMatch = trimmedLine.match(/^(\d+)\.\s+(.*)$/);
    if (orderedMatch) {
      flushParagraph();
      blocks.push({
        type: 'orderedItem',
        index: Number(orderedMatch[1]),
        content: orderedMatch[2].trim(),
      });
      continue;
    }

    const unorderedMatch = trimmedLine.match(/^[-*+]\s+(.*)$/);
    if (unorderedMatch) {
      flushParagraph();
      blocks.push({ type: 'unorderedItem', content: unorderedMatch[1].trim() });
      continue;
    }

    paragraphLines.push(trimmedLine.trim());
  }

  flushParagraph();

  if (inCodeBlock && codeLines.length > 0) {
    blocks.push({ type: 'code', content: codeLines.join('\n') });
  }

  return blocks;
};

const renderInlineMarkdown = (text: string, style: any, keyPrefix: string) => {
  const nodes: React.ReactNode[] = [];
  let remaining = text;
  let keyIndex = 0;

  const pushText = (value: string, nodeStyle?: any) => {
    if (!value) return;
    nodes.push(
      <Text key={`${keyPrefix}-${keyIndex++}`} style={nodeStyle ?? style}>
        {value}
      </Text>
    );
  };

  while (remaining.length > 0) {
    const matches = [
      { type: 'bold', regex: /\*\*(.+?)\*\*/ },
      { type: 'code', regex: /`([^`]+)`/ },
      { type: 'italic', regex: /\*(?!\*)(.+?)\*/ },
    ]
      .map(pattern => {
        const match = remaining.match(pattern.regex);
        return match
          ? { type: pattern.type, text: match[1], index: match.index ?? 0, full: match[0] }
          : null;
      })
      .filter(Boolean)
      .sort((left, right) => (left!.index - right!.index));

    const next = matches[0];

    if (!next) {
      pushText(remaining);
      break;
    }

    if (next.index > 0) {
      pushText(remaining.slice(0, next.index));
    }

    if (next.type === 'bold') {
      pushText(next.text, [style, inlineStyles.bold]);
    } else if (next.type === 'italic') {
      pushText(next.text, [style, inlineStyles.italic]);
    } else {
      pushText(next.text, [style, inlineStyles.code]);
    }

    remaining = remaining.slice(next.index + next.full.length);
  }

  return nodes;
};

export const MessageBubble: React.FC<Props> = ({ message }) => {
  const isUser = message.role === 'user';
  const textStyle = isUser ? styles.userText : styles.aiText;
  const blocks = isUser ? [] : parseMarkdownBlocks(message.content);

  return (
    <View style={[styles.container, isUser ? styles.userContainer : styles.aiContainer]}>
      <View style={[styles.bubble, isUser ? styles.userBubble : styles.aiBubble]}>
        {isUser ? (
          <Text style={[styles.text, styles.userText]}>{message.content}</Text>
        ) : (
          <View style={styles.markdownContainer}>
            {blocks.map((block, index) => {
              if (block.type === 'code') {
                return (
                  <View key={`code-${index}`} style={styles.codeBlock}>
                    <Text style={[styles.text, styles.codeText]}>{block.content}</Text>
                  </View>
                );
              }

              if (block.type === 'heading') {
                return (
                  <Text
                    key={`heading-${index}`}
                    style={[
                      styles.text,
                      styles.aiText,
                      block.level === 1 && styles.heading1,
                      block.level === 2 && styles.heading2,
                      block.level === 3 && styles.heading3,
                    ]}
                  >
                    {renderInlineMarkdown(block.content, textStyle, `heading-${index}`)}
                  </Text>
                );
              }

              if (block.type === 'quote') {
                return (
                  <View key={`quote-${index}`} style={styles.quoteBlock}>
                    <Text style={[styles.text, styles.aiText]}>
                      {renderInlineMarkdown(block.content, textStyle, `quote-${index}`)}
                    </Text>
                  </View>
                );
              }

              if (block.type === 'orderedItem') {
                return (
                  <View key={`ordered-${index}`} style={styles.listRow}>
                    <Text style={[styles.text, styles.listMarker, styles.aiText]}>
                      {block.index}.
                    </Text>
                    <Text style={[styles.text, styles.aiText, styles.listContent]}>
                      {renderInlineMarkdown(block.content, textStyle, `ordered-${index}`)}
                    </Text>
                  </View>
                );
              }

              if (block.type === 'unorderedItem') {
                return (
                  <View key={`unordered-${index}`} style={styles.listRow}>
                    <Text style={[styles.text, styles.listMarker, styles.aiText]}>•</Text>
                    <Text style={[styles.text, styles.aiText, styles.listContent]}>
                      {renderInlineMarkdown(block.content, textStyle, `unordered-${index}`)}
                    </Text>
                  </View>
                );
              }

              return (
                <Text key={`paragraph-${index}`} style={[styles.text, styles.aiText, styles.paragraph]}>
                  {renderInlineMarkdown(block.content, textStyle, `paragraph-${index}`)}
                </Text>
              );
            })}
          </View>
        )}
      </View>
      <Text style={styles.timestamp}>
        {message.timestamp.toLocaleTimeString('es-EC', {
          hour: '2-digit', minute: '2-digit',
        })}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { marginVertical: 4, marginHorizontal: 12, maxWidth: '80%' },
  userContainer: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  aiContainer:  { alignSelf: 'flex-start', alignItems: 'flex-start' },
  bubble:       { borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 },
  userBubble:   { backgroundColor: '#2563EB', borderBottomRightRadius: 4 },
  aiBubble:     { backgroundColor: '#F1F5F9', borderBottomLeftRadius: 4 },
  text:         { fontSize: 15, lineHeight: 21 },
  userText:     { color: '#FFFFFF' },
  aiText:       { color: '#1E293B' },
  markdownContainer: {
    gap: 6,
  },
  paragraph: {
    marginBottom: 0,
  },
  heading1: {
    fontSize: 18,
    fontWeight: '700',
  },
  heading2: {
    fontSize: 17,
    fontWeight: '700',
  },
  heading3: {
    fontSize: 16,
    fontWeight: '700',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  listMarker: {
    width: 18,
    textAlign: 'right',
    marginRight: 6,
  },
  listContent: {
    flex: 1,
  },
  quoteBlock: {
    borderLeftWidth: 3,
    borderLeftColor: '#94A3B8',
    paddingLeft: 10,
    marginLeft: 2,
  },
  codeBlock: {
    backgroundColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  codeText: {
    color: '#0F172A',
    fontFamily: 'Courier New',
    fontSize: 13,
  },
  timestamp:    { fontSize: 10, color: '#94A3B8', marginTop: 2 },
});

const inlineStyles = StyleSheet.create({
  bold: {
    fontWeight: '700',
  },
  italic: {
    fontStyle: 'italic',
  },
  code: {
    backgroundColor: '#E2E8F0',
    borderRadius: 4,
    color: '#0F172A',
    fontFamily: 'Courier New',
    fontSize: 13,
    paddingHorizontal: 4,
  },
});
