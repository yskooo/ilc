import React, { useEffect } from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { ISLAND, TYPO } from '../constants/uiTokens';

function Spark({ index, progress }: { index:number; progress:SharedValue<number> }) {
  const angle = index * Math.PI / 8;
  const radius = index % 2 ? 49 : 68;
  const style = useAnimatedStyle(() => {
    const t = progress.value;
    const spread = 1 - (1-t) ** 3;
    return {
      opacity: Math.min(1, t * 12, (1-t) * 3),
      transform: [
        { translateX: Math.cos(angle) * radius * spread },
        { translateY: Math.sin(angle) * radius * .7 * spread + 30 * t*t - 16 * spread },
        { rotate: (angle + t * 5) + 'rad' },
      ],
    };
  });
  return <Animated.View style={[{position:'absolute',width:6,height:10,borderRadius:3,
    backgroundColor:[ISLAND.green,'#F8AB26','#18B7AD','#E97845'][index%4]},style]} />;
}

export function Celebration({label="Your gift is ready!"}:{label?:string}) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);
  useEffect(() => {
    if (!reduced) progress.value = withTiming(1, {duration:950, easing:Easing.linear});
  }, [reduced, progress]);
  const pop = useAnimatedStyle(() => ({
    transform:[{scale:reduced ? 1 : 1 - .5 * Math.exp(-9 * progress.value) * Math.cos(18 * progress.value)}],
  }));
  return <View style={{alignItems:'center',gap:4}}>
    <View accessible={false} style={{height:82,alignItems:'center',justifyContent:'center'}}>
      {!reduced && Array.from({length:16},(_,index)=><Spark key={index} index={index} progress={progress}/>)}
      <Animated.View style={pop}><Ionicons name="checkmark-circle" size={58} color={ISLAND.green}/></Animated.View>
    </View>
    {!!label&&<Text accessibilityRole="alert" style={[TYPO.h3,{color:ISLAND.green}]}>{label}</Text>}
  </View>;
}
