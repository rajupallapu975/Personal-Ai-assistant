import React, { useEffect, useRef, useMemo } from 'react';
import { View, StyleSheet, Animated, Dimensions, Easing } from 'react-native';
import Svg, { Line, Circle } from 'react-native-svg';
import { gruvbox } from '../theme';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedLine = Animated.createAnimatedComponent(Line);

const NUM_NODES = 18;
const CONNECTION_DIST = 160;

interface Node {
  x: number;
  y: number;
  r: number;
  layer: number;
}

interface Connection {
  from: number;
  to: number;
}

function generateNodes(): Node[] {
  const nodes: Node[] = [];
  const cx = SCREEN_W / 2;
  const cy = SCREEN_H / 2 - 40;

  for (let i = 0; i < NUM_NODES; i++) {
    const angle = (i / NUM_NODES) * Math.PI * 2 + Math.random() * 0.5;
    const layer = i < 5 ? 0 : i < 12 ? 1 : 2;
    const radiusRange = layer === 0 ? 40 : layer === 1 ? 120 : 190;
    const spread = 30 + Math.random() * 20;
    const dist = radiusRange + (Math.random() - 0.5) * spread;

    nodes.push({
      x: cx + Math.cos(angle) * dist,
      y: cy + Math.sin(angle) * dist * 0.75,
      r: layer === 0 ? 5 + Math.random() * 3 : layer === 1 ? 3.5 + Math.random() * 2.5 : 2.5 + Math.random() * 2,
      layer,
    });
  }
  return nodes;
}

function generateConnections(nodes: Node[]): Connection[] {
  const conns: Connection[] = [];
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const dx = nodes[i].x - nodes[j].x;
      const dy = nodes[i].y - nodes[j].y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < CONNECTION_DIST && Math.abs(nodes[i].layer - nodes[j].layer) <= 1) {
        conns.push({ from: i, to: j });
      }
    }
  }
  return conns;
}

interface Props {
  isActive: boolean;
}

export default function NeuralNetworkViz({ isActive }: Props) {
  const nodes = useMemo(() => generateNodes(), []);
  const connections = useMemo(() => generateConnections(nodes), [nodes]);

  const nodeAnims = useRef(nodes.map(() => new Animated.Value(0))).current;
  const connAnims = useRef(connections.map(() => new Animated.Value(0))).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Idle breathing animation — always runs
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 3000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 3000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, []);

  useEffect(() => {
    if (isActive) {
      // Active state: staggered node pulses
      const nodeAnimations = nodeAnims.map((anim, i) =>
        Animated.loop(
          Animated.sequence([
            Animated.delay(i * 80),
            Animated.timing(anim, {
              toValue: 1,
              duration: 400,
              easing: Easing.out(Easing.quad),
              useNativeDriver: false,
            }),
            Animated.timing(anim, {
              toValue: 0,
              duration: 500,
              easing: Easing.in(Easing.quad),
              useNativeDriver: false,
            }),
            Animated.delay(Math.max(0, (NUM_NODES - i) * 60)),
          ])
        )
      );

      const connAnimations = connAnims.map((anim, i) =>
        Animated.loop(
          Animated.sequence([
            Animated.delay(i * 50 + 100),
            Animated.timing(anim, {
              toValue: 1,
              duration: 350,
              easing: Easing.out(Easing.quad),
              useNativeDriver: false,
            }),
            Animated.timing(anim, {
              toValue: 0,
              duration: 450,
              easing: Easing.in(Easing.quad),
              useNativeDriver: false,
            }),
            Animated.delay(Math.max(0, (connections.length - i) * 30)),
          ])
        )
      );

      nodeAnimations.forEach((a) => a.start());
      connAnimations.forEach((a) => a.start());

      return () => {
        nodeAnimations.forEach((a) => a.stop());
        connAnimations.forEach((a) => a.stop());
        nodeAnims.forEach((a) => a.setValue(0));
        connAnims.forEach((a) => a.setValue(0));
      };
    } else {
      nodeAnims.forEach((a) => a.setValue(0));
      connAnims.forEach((a) => a.setValue(0));
    }
  }, [isActive]);

  return (
    <View style={styles.container}>
      <Svg width={SCREEN_W} height={SCREEN_H} style={StyleSheet.absoluteFill}>
        {/* Connections */}
        {connections.map((conn, i) => {
          const from = nodes[conn.from];
          const to = nodes[conn.to];

          const activeOpacity = connAnims[i].interpolate({
            inputRange: [0, 1],
            outputRange: [0.08, 0.5],
          });

          const idleOpacity = pulseAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [0.04, 0.12],
          });

          const opacity = isActive ? activeOpacity : idleOpacity;

          return (
            <AnimatedLine
              key={`conn-${i}`}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              stroke={gruvbox.aqua}
              strokeWidth={1.2}
              opacity={opacity}
            />
          );
        })}

        {/* Nodes */}
        {nodes.map((node, i) => {
          const activeScale = nodeAnims[i].interpolate({
            inputRange: [0, 1],
            outputRange: [node.r, node.r * 1.8],
          });

          const activeOpacity = nodeAnims[i].interpolate({
            inputRange: [0, 1],
            outputRange: [0.3, 1],
          });

          const idleScale = pulseAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [node.r * 0.8, node.r * 1.1],
          });

          const idleOpacity = pulseAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [0.15, 0.35],
          });

          const r = isActive ? activeScale : idleScale;
          const opacity = isActive ? activeOpacity : idleOpacity;

          return (
            <AnimatedCircle
              key={`node-${i}`}
              cx={node.x}
              cy={node.y}
              r={r}
              fill={node.layer === 0 ? gruvbox.aqua : node.layer === 1 ? gruvbox.green : gruvbox.blue}
              opacity={opacity}
            />
          );
        })}

        {/* Center glow node */}
        <AnimatedCircle
          cx={SCREEN_W / 2}
          cy={SCREEN_H / 2 - 40}
          r={pulseAnim.interpolate({
            inputRange: [0, 1],
            outputRange: isActive ? [12, 20] : [8, 12],
          })}
          fill={gruvbox.aqua}
          opacity={pulseAnim.interpolate({
            inputRange: [0, 1],
            outputRange: isActive ? [0.6, 1] : [0.2, 0.4],
          })}
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
  },
});
