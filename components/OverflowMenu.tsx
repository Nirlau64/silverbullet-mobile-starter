import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, TouchableWithoutFeedback, Platform } from 'react-native';
import { useTheme } from '../utils/Theme';

export interface MenuItem {
  label: string;
  onPress: () => void;
  icon?: string;
  destructive?: boolean;
}

interface OverflowMenuProps {
  visible: boolean;
  onClose: () => void;
  items: MenuItem[];
  anchor: { x: number; y: number };
}

const OverflowMenu: React.FC<OverflowMenuProps> = ({ visible, onClose, items, anchor }) => {
  const { colors, isDark } = useTheme();

  if (!visible) return null;

  return (
    <Modal
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
      animationType="fade"
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.overlay}>
          <View 
            style={[
              styles.menuContainer, 
              { 
                backgroundColor: colors.surface,
                top: anchor.y + 10,
                right: 20,
              },
              styles.shadow
            ]}
          >
            {items.map((item, index) => (
              <TouchableOpacity
                key={index}
                style={[
                  styles.menuItem,
                  index < items.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.borderSecondary }
                ]}
                onPress={() => {
                  item.onPress();
                  onClose();
                }}
              >
                {item.icon && <Text style={styles.icon}>{item.icon}</Text>}
                <Text style={[
                  styles.label, 
                  { color: item.destructive ? colors.error : colors.text }
                ]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  menuContainer: {
    position: 'absolute',
    borderRadius: 12,
    minWidth: 200,
    overflow: 'hidden',
    paddingVertical: 4,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  icon: {
    fontSize: 18,
    marginRight: 12,
  },
  label: {
    fontSize: 16,
  },
  shadow: {
    ...Platform.select({
      android: { elevation: 8 },
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 4.65,
      }
    })
  }
});

export default OverflowMenu;
