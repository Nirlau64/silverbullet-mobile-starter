import { useColorScheme } from 'react-native';

export const Colors = {
  light: {
    background: '#ffffff',
    surface: '#f8f9fa',
    text: '#202124',
    textSecondary: '#5f6368',
    primary: '#1a73e8',
    secondary: '#e8f0fe',
    border: '#dee2e6',
    borderSecondary: '#eeeeee',
    inputBackground: '#f1f3f4',
    codeBackground: '#f5f5f5',
    codeInlineBackground: '#f0f0f0',
    error: '#d93025',
    success: '#1e8e3e',
    divider: '#cccccc',
  },
  dark: {
    background: '#121212',
    surface: '#1e1e1e',
    text: '#E0E0E0',
    textSecondary: '#A0A0A0',
    primary: '#BB86FC',
    secondary: '#3700B3',
    border: '#333333',
    borderSecondary: '#444444',
    inputBackground: '#2c2c2c',
    codeBackground: '#2d2d2d',
    codeInlineBackground: '#3d3d3d',
    error: '#cf6679',
    success: '#03dac6',
    divider: '#555555',
  },
};

export function useTheme() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;

  return {
    colors,
    isDark,
    colorScheme,
  };
}
