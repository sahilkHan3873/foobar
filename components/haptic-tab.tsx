import { BottomTabNavigationEventMap } from '@react-navigation/bottom-tabs';
import { NavigationHelpers, ParamListBase, TabNavigationState } from '@react-navigation/native';
import { Pressable, PressableProps } from 'react-native';
import * as Haptics from 'expo-haptics';

export function HapticTab(
  props: PressableProps & {
    state: TabNavigationState<ParamListBase>;
    descriptors: Record<string, any>;
    navigation: NavigationHelpers<ParamListBase, BottomTabNavigationEventMap>;
  }
) {
  return (
    <Pressable
      onPress={(e: any) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        props.onPress?.(e);
      }}
      {...props}
    />
  );
}
