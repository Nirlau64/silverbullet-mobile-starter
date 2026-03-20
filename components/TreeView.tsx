import React, { useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View, Platform } from 'react-native';
import { TreeNode } from '../utils/treeUtils';
import { useTheme } from '../utils/Theme';

interface TreeViewProps {
  nodes: TreeNode[];
  onPageSelect: (pageName: string) => void;
}

const TreeItem: React.FC<{ node: TreeNode; onPageSelect: (pageName: string) => void; level: number }> = ({ node, onPageSelect, level }) => {
  const { colors, isDark } = useTheme();
  const [isOpen, setIsOpen] = useState(false);

  const handlePress = () => {
    if (node.type === 'folder') {
      setIsOpen(!isOpen);
    } else {
      onPageSelect(node.fullName);
    }
  };

  return (
    <View style={{ marginLeft: level * 12 }}>
      <TouchableOpacity 
        onPress={handlePress} 
        style={[
          styles.item, 
          { 
            backgroundColor: colors.surface,
            borderBottomColor: colors.borderSecondary,
            marginVertical: 2,
            marginRight: 10,
            borderRadius: 8,
          },
          level === 0 && styles.cardShadow
        ]}
      >
        <Text style={node.type === 'folder' ? [styles.folderText, { color: colors.primary }] : [styles.fileText, { color: colors.text }]}>
          {node.type === 'folder' ? (isOpen ? '▼ ' : '▶ ') : '📄 '}
          {node.name}
        </Text>
      </TouchableOpacity>
      {isOpen && node.children.map((child) => (
        <TreeItem key={child.fullName} node={child} onPageSelect={onPageSelect} level={level + 1} />
      ))}
    </View>
  );
};

const TreeView: React.FC<TreeViewProps> = ({ nodes, onPageSelect }) => {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        data={nodes}
        keyExtractor={(item) => item.fullName}
        contentContainerStyle={{ padding: 10 }}
        renderItem={({ item }) => (
          <TreeItem node={item} onPageSelect={onPageSelect} level={0} />
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  item: {
    paddingVertical: 14,
    paddingHorizontal: 15,
    borderBottomWidth: 0.5,
  },
  cardShadow: {
    ...Platform.select({
      android: { elevation: 2 },
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 1 }
    })
  },
  folderText: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  fileText: {
    fontSize: 18,
  },
});

export default TreeView;
