import React, { useEffect, useState, useMemo } from 'react';
import { StyleSheet, View, ActivityIndicator, FlatList, Text } from 'react-native';
import Markdown, { ASTNode } from 'react-native-markdown-display';
import { Image } from 'expo-image';
import { SpaceLuaParser } from '../utils/SpaceLuaParser';
import { ApiService } from '../ApiService';
import { useTheme } from '../utils/Theme';
import AppConfig from '../utils/AppConfig';

interface MarkdownViewProps {
  content: string;
  isOffline?: boolean;
  onLinkPress?: (pageName: string) => void;
}

const MarkdownView: React.FC<MarkdownViewProps> = ({ content, isOffline, onLinkPress }) => {
  const { colors, isDark } = useTheme();
  const [processedContent, setProcessedContent] = useState(content);
  const [loadingLua, setLoadingLua] = useState(false);

  useEffect(() => {
    const processLua = async () => {
      // WikiLink transformation: [[Page]] -> [Page](Page) or [[Page|Text]] -> [Text](Page)
      let currentContent = content.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (match, page, text) => {
        const linkText = text || page;
        return `[${linkText}](${page})`;
      });

      // Wenn Offline, kein Lua-Processing (da Server-Abfrage nötig)
      if (isOffline) {
        setProcessedContent(currentContent);
        return;
      }

      const blocks = SpaceLuaParser.findBlocks(currentContent);
      if (blocks.length === 0) {
        setProcessedContent(currentContent);
        return;
      }

      setLoadingLua(true);
      let newContent = currentContent;

      try {
        for (const block of blocks) {
          try {
            const result = await ApiService.evalLua(block.expression);
            let replacement = '';
            
            if (Array.isArray(result)) {
              replacement = result.map(item => {
                if (typeof item === 'object') {
                  return `- ${item.name || JSON.stringify(item)}`;
                }
                return `- ${item}`;
              }).join('\n');
            } else {
              replacement = String(result);
            }

            newContent = newContent.replace(block.fullMatch, replacement);
          } catch (e) {
            console.error('Error in Lua block:', block.expression, e);
            newContent = newContent.replace(block.fullMatch, `*Lua Error: ${block.expression}*`);
          }
        }
        setProcessedContent(newContent);
      } finally {
        setLoadingLua(false);
      }
    };

    processLua();
  }, [content, isOffline]);

  const segments = useMemo(() => {
    const rawSegments = processedContent.split(/\n\n+/);
    return rawSegments.filter(s => s.trim().length > 0);
  }, [processedContent]);

  const markdownStyles = useMemo(() => StyleSheet.create({
    body: {
      fontSize: 18,
      color: colors.text,
      lineHeight: 26,
    },
    heading1: {
      fontSize: 32,
      fontWeight: 'bold',
      color: colors.text,
      marginBottom: 15,
      marginTop: 20,
    },
    heading2: {
      fontSize: 28,
      fontWeight: 'bold',
      color: colors.text,
      marginBottom: 10,
      marginTop: 15,
    },
    heading3: {
      fontSize: 24,
      fontWeight: '600',
      color: colors.text,
      marginBottom: 8,
      marginTop: 12,
    },
    paragraph: {
      marginBottom: 0,
    },
    list_item: {
      marginBottom: 5,
    },
    code_inline: {
      backgroundColor: colors.codeInlineBackground,
      padding: 2,
      borderRadius: 4,
      fontFamily: 'monospace',
      color: isDark ? '#FFCC80' : '#d14', // Light orange for dark mode, red for light
    },
    code_block: {
      backgroundColor: colors.codeBackground,
      padding: 15,
      borderRadius: 8,
      fontFamily: 'monospace',
      marginVertical: 10,
      color: colors.text,
    },
    blockquote: {
      borderLeftWidth: 4,
      borderLeftColor: colors.divider,
      paddingLeft: 15,
      marginVertical: 10,
      fontStyle: 'italic',
      backgroundColor: isDark ? '#252525' : '#f9f9f9',
    },
    table: {
      borderWidth: 1,
      borderColor: colors.divider,
      marginVertical: 10,
    },
    th: {
      backgroundColor: colors.surface,
      padding: 8,
      fontWeight: 'bold',
      color: colors.text,
    },
    td: {
      padding: 8,
      borderWidth: 1,
      borderColor: colors.borderSecondary,
      color: colors.text,
    },
    link: {
      color: colors.primary,
      textDecorationLine: 'underline',
      fontWeight: '600',
    }
  }), [colors, isDark]);

  const renderSegment = ({ item }: { item: string }) => (
    <Markdown 
      style={markdownStyles}
      onLinkPress={(url) => {
        if (onLinkPress && !url.startsWith('http')) {
          onLinkPress(decodeURIComponent(url));
          return false;
        }
        return true;
      }}
      rules={{
        image: (node: ASTNode, children: any, parent: any, styles: any) => {
          const { src, alt } = node.attributes;
          const uri = src.startsWith('http') ? src : `${AppConfig.WIKI_URL}${src.startsWith('/') ? '' : '/'}${src}`;
          
          const headers: Record<string, string> = {
            'X-Sync-Mode': AppConfig.SYNC_MODE,
          };

          if (AppConfig.AUTH_TOKEN) {
            headers['Authorization'] = `Bearer ${AppConfig.AUTH_TOKEN}`;
          }

          if (AppConfig.CLOUDFLARE_ACCESS.CLIENT_ID && AppConfig.CLOUDFLARE_ACCESS.CLIENT_SECRET) {
            headers['CF-Access-Client-Id'] = AppConfig.CLOUDFLARE_ACCESS.CLIENT_ID;
            headers['CF-Access-Client-Secret'] = AppConfig.CLOUDFLARE_ACCESS.CLIENT_SECRET;
          }

          return (
            <View key={node.key} style={styles.imageContainer}>
              <Image
                source={{ 
                  uri,
                  headers
                }}
                style={{ width: '100%', aspectRatio: 16/9 }}
                contentFit="contain"
                transition={200}
                cachePolicy="disk"
              />
              {alt ? <Text style={[styles.imageCaption, { color: colors.textSecondary }]}>{alt}</Text> : null}
            </View>
          );
        }
      }}
    >
      {item}
    </Markdown>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {loadingLua && <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 10 }} />}
      <FlatList
        data={segments}
        renderItem={renderSegment}
        keyExtractor={(_, index) => `segment-${index}`}
        contentContainerStyle={styles.listContent}
        initialNumToRender={5}
        maxToRenderPerBatch={5}
        windowSize={10}
        removeClippedSubviews={true}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    padding: 20,
  },
  imageContainer: {
    marginVertical: 10,
    width: '100%',
  },
  imageCaption: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 5,
  }
});

export default MarkdownView;
