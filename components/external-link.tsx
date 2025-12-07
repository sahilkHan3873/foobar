import { Text, Pressable, PressableProps } from 'react-native';
import { openBrowserAsync } from 'expo-web-browser';
import { Platform } from 'react-native';

export function ExternalLink(
  props: PressableProps & { href: string; children?: React.ReactNode }
) {
  const { href, children, onPress, ...rest } = props;

  return (
    <Pressable
      onPress={async (e: any) => {
        if (Platform.OS !== 'web') {
          e.preventDefault?.();
          await openBrowserAsync(href);
        }
        onPress?.(e);
      }}
      {...rest}
    >
      {children}
    </Pressable>
  );
}
