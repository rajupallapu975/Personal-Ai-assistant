import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  StyleSheet,
  Dimensions,
  Animated,
  Text,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { gruvbox } from '../theme';
import { Ionicons } from '@expo/vector-icons';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Facility rooms layout
const ROOMS = {
  commandCenter: { x: 20, y: 80, w: 180, h: 120, name: 'Command', color: gruvbox.blue },
  serverRoom: { x: 220, y: 80, w: 160, h: 120, name: 'Servers', color: gruvbox.green },
  lounge: { x: 20, y: 220, w: 200, h: 140, name: 'Lounge', color: gruvbox.purple },
  workshop: { x: 240, y: 220, w: 140, h: 140, name: 'Workshop', color: gruvbox.yellow },
};

// Agent types with different appearances
interface Agent {
  id: string;
  name: string;
  role: 'crawler' | 'analyzer' | 'builder' | 'manager';
  status: 'idle' | 'working' | 'moving' | 'resting';
  task?: string;
  x: number;
  y: number;
  targetX?: number;
  targetY?: number;
  activity?: 'cards' | 'billiards' | 'none';
}

// Animated agent character
const AgentCharacter: React.FC<{
  agent: Agent;
  onPress: (agent: Agent) => void;
}> = ({ agent, onPress }) => {
  const bounceAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (agent.status === 'working') {
      // Working bounce animation
      Animated.loop(
        Animated.sequence([
          Animated.timing(bounceAnim, {
            toValue: -3,
            duration: 200,
            useNativeDriver: true,
          }),
          Animated.timing(bounceAnim, {
            toValue: 0,
            duration: 200,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else if (agent.status === 'idle') {
      // Idle gentle sway
      Animated.loop(
        Animated.sequence([
          Animated.timing(bounceAnim, {
            toValue: -1,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(bounceAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      bounceAnim.setValue(0);
    }
  }, [agent.status]);

  useEffect(() => {
    // Scale pulse when selected
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      friction: 3,
    }).start();
  }, []);

  const getRoleIcon = () => {
    switch (agent.role) {
      case 'crawler': return 'globe';
      case 'analyzer': return 'search';
      case 'builder': return 'hammer';
      case 'manager': return 'briefcase';
      default: return 'person';
    }
  };

  const getRoleColor = () => {
    switch (agent.role) {
      case 'crawler': return gruvbox.blue;
      case 'analyzer': return gruvbox.green;
      case 'builder': return gruvbox.yellow;
      case 'manager': return gruvbox.purple;
      default: return gruvbox.fg;
    }
  };

  return (
    <TouchableOpacity onPress={() => onPress(agent)} activeOpacity={0.8}>
      <Animated.View
        style={[
          styles.agent,
          {
            transform: [
              { translateX: agent.x },
              { translateY: agent.y },
              { translateY: bounceAnim },
              { scale: scaleAnim },
            ],
          },
        ]}
      >
        {/* Agent body */}
        <View style={[styles.agentBody, { backgroundColor: getRoleColor() }]}>
          <Ionicons name={getRoleIcon()} size={12} color={gruvbox.bg} />
        </View>
        {/* Status indicator */}
        <View
          style={[
            styles.statusDot,
            {
              backgroundColor:
                agent.status === 'working'
                  ? gruvbox.green
                  : agent.status === 'idle'
                    ? gruvbox.yellow
                    : gruvbox.gray,
            },
          ]}
        />
        {/* Name tag */}
        <Text style={styles.agentName}>{agent.name}</Text>
      </Animated.View>
    </TouchableOpacity>
  );
};

// Idle activity: Card game
const CardGame: React.FC<{ x: number; y: number }> = ({ x, y }) => {
  const cardAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(cardAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(cardAnim, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  return (
    <View style={[styles.cardGame, { left: x, top: y }]}>
      <View style={styles.table} />
      {/* Cards */}
      <Animated.View
        style={[
          styles.card,
          {
            transform: [
              {
                rotate: cardAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0deg', '10deg'],
                })
              },
            ],
          },
        ]}
      />
      <View style={[styles.card, { left: 8, top: -2 }]} />
      <View style={[styles.card, { left: 16, top: 0 }]} />
    </View>
  );
};

// Idle activity: Billiards table
const BilliardsTable: React.FC<{ x: number; y: number }> = ({ x, y }) => {
  const ballAnim = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(ballAnim, {
          toValue: { x: 20, y: 10 },
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(ballAnim, {
          toValue: { x: -10, y: 20 },
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(ballAnim, {
          toValue: { x: 0, y: 0 },
          duration: 600,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  return (
    <View style={[styles.billiards, { left: x, top: y }]}>
      <View style={styles.tableSurface}>
        {/* Pockets */}
        <View style={[styles.pocket, { left: 2, top: 2 }]} />
        <View style={[styles.pocket, { right: 2, top: 2 }]} />
        <View style={[styles.pocket, { left: 2, bottom: 2 }]} />
        <View style={[styles.pocket, { right: 2, bottom: 2 }]} />
        {/* Animated ball */}
        <Animated.View
          style={[
            styles.ball,
            {
              transform: [
                { translateX: ballAnim.x },
                { translateY: ballAnim.y },
              ],
            },
          ]}
        />
      </View>
    </View>
  );
};

// Room component
const Room: React.FC<{
  roomKey: string;
  room: typeof ROOMS.commandCenter;
  agents: Agent[];
  onAgentPress: (agent: Agent) => void;
}> = ({ roomKey, room, agents, onAgentPress }) => {
  const roomAgents = agents.filter(
    (a) =>
      a.x >= room.x &&
      a.x <= room.x + room.w &&
      a.y >= room.y &&
      a.y <= room.y + room.h
  );

  const idleAgents = roomAgents.filter((a) => a.status === 'idle');
  const hasCardGame = idleAgents.length >= 2 && roomKey === 'lounge';
  const hasBilliards = idleAgents.length >= 1 && roomKey === 'lounge';

  return (
    <View
      style={[
        styles.room,
        {
          left: room.x,
          top: room.y,
          width: room.w,
          height: room.h,
          borderColor: room.color,
        },
      ]}
    >
      {/* Room label */}
      <View style={[styles.roomLabel, { backgroundColor: room.color }]}>
        <Text style={styles.roomName}>{room.name}</Text>
        <Text style={styles.roomCount}>{roomAgents.length}</Text>
      </View>

      {/* Idle activities in lounge */}
      {hasCardGame && <CardGame x={room.w / 2 - 20} y={room.h / 2 + 10} />}
      {hasBilliards && <BilliardsTable x={room.w - 60} y={room.h / 2 - 20} />}

      {/* Agents in room */}
      {roomAgents.map((agent) => (
        <AgentCharacter key={agent.id} agent={agent} onPress={onAgentPress} />
      ))}
    </View>
  );
};

export default function FacilityScreen() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [facilityStats, setFacilityStats] = useState({
    total: 0,
    working: 0,
    idle: 0,
    tasksCompleted: 0,
  });

  // Initialize mock agents (replace with real OpenClaw API later)
  useEffect(() => {
    const mockAgents: Agent[] = [
      { id: '1', name: 'Alpha', role: 'manager', status: 'working', x: 60, y: 110, task: 'Monitoring systems' },
      { id: '2', name: 'Beta', role: 'crawler', status: 'working', x: 260, y: 120, task: 'Scraping web data' },
      { id: '3', name: 'Gamma', role: 'analyzer', status: 'idle', x: 80, y: 280, task: undefined },
      { id: '4', name: 'Delta', role: 'builder', status: 'idle', x: 110, y: 290, task: undefined },
      { id: '5', name: 'Epsilon', role: 'crawler', status: 'working', x: 280, y: 260, task: 'API integration' },
      { id: '6', name: 'Zeta', role: 'analyzer', status: 'resting', x: 300, y: 130, task: undefined },
    ];
    setAgents(mockAgents);

    // Simulate agent movement and status changes
    const interval = setInterval(() => {
      setAgents((prev) =>
        prev.map((agent) => {
          // Randomly change status
          if (Math.random() < 0.1) {
            const statuses: Agent['status'][] = ['idle', 'working', 'resting'];
            const newStatus = statuses[Math.floor(Math.random() * statuses.length)];
            return { ...agent, status: newStatus };
          }
          return agent;
        })
      );
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  // Update stats when agents change
  useEffect(() => {
    setFacilityStats({
      total: agents.length,
      working: agents.filter((a) => a.status === 'working').length,
      idle: agents.filter((a) => a.status === 'idle').length,
      tasksCompleted: 47, // Mock stat
    });
  }, [agents]);

  const handleAgentPress = useCallback((agent: Agent) => {
    setSelectedAgent(agent);
  }, []);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>OpenClaw Facility</Text>
        <View style={styles.stats}>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{facilityStats.total}</Text>
            <Text style={styles.statLabel}>Agents</Text>
          </View>
          <View style={styles.stat}>
            <Text style={[styles.statValue, { color: gruvbox.green }]}>
              {facilityStats.working}
            </Text>
            <Text style={styles.statLabel}>Active</Text>
          </View>
          <View style={styles.stat}>
            <Text style={[styles.statValue, { color: gruvbox.yellow }]}>
              {facilityStats.idle}
            </Text>
            <Text style={styles.statLabel}>Idle</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{facilityStats.tasksCompleted}</Text>
            <Text style={styles.statLabel}>Done</Text>
          </View>
        </View>
      </View>

      {/* Facility Map */}
      <ScrollView style={styles.mapContainer} contentContainerStyle={styles.mapContent}>
        <View style={styles.facility}>
          {/* Background grid */}
          <View style={styles.grid}>
            {Array.from({ length: 10 }).map((_, i) => (
              <View key={`h${i}`} style={[styles.gridLine, { top: i * 40 }]} />
            ))}
            {Array.from({ length: 10 }).map((_, i) => (
              <View key={`v${i}`} style={[styles.gridLine, styles.gridV, { left: i * 40 }]} />
            ))}
          </View>

          {/* Rooms */}
          {Object.entries(ROOMS).map(([key, room]) => (
            <Room
              key={key}
              roomKey={key}
              room={room}
              agents={agents}
              onAgentPress={handleAgentPress}
            />
          ))}
        </View>
      </ScrollView>

      {/* Selected Agent Info */}
      {selectedAgent && (
        <View style={styles.infoPanel}>
          <View style={styles.infoHeader}>
            <View
              style={[
                styles.infoRole,
                {
                  backgroundColor:
                    selectedAgent.role === 'manager'
                      ? gruvbox.purple
                      : selectedAgent.role === 'crawler'
                        ? gruvbox.blue
                        : selectedAgent.role === 'analyzer'
                          ? gruvbox.green
                          : gruvbox.yellow,
                },
              ]}
            >
              <Ionicons
                name={
                  selectedAgent.role === 'manager'
                    ? 'briefcase'
                    : selectedAgent.role === 'crawler'
                      ? 'globe'
                      : selectedAgent.role === 'analyzer'
                        ? 'search'
                        : 'hammer'
                }
                size={16}
                color={gruvbox.bg}
              />
            </View>
            <View>
              <Text style={styles.infoName}>{selectedAgent.name}</Text>
              <Text style={styles.infoRoleText}>
                {selectedAgent.role.charAt(0).toUpperCase() + selectedAgent.role.slice(1)}
              </Text>
            </View>
          </View>
          <View style={styles.infoStatus}>
            <Text style={styles.infoStatusLabel}>Status:</Text>
            <Text
              style={[
                styles.infoStatusValue,
                {
                  color:
                    selectedAgent.status === 'working'
                      ? gruvbox.green
                      : selectedAgent.status === 'idle'
                        ? gruvbox.yellow
                        : gruvbox.gray,
                },
              ]}
            >
              {selectedAgent.status.toUpperCase()}
            </Text>
          </View>
          {selectedAgent.task && (
            <View style={styles.infoTask}>
              <Text style={styles.infoTaskLabel}>Current Task:</Text>
              <Text style={styles.infoTaskValue}>{selectedAgent.task}</Text>
            </View>
          )}
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={() => setSelectedAgent(null)}
          >
            <Text style={styles.closeBtnText}>Close</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: gruvbox.bg,
  },
  header: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: gruvbox.bgSoft,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: gruvbox.fg,
    marginBottom: 12,
  },
  stats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  stat: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: gruvbox.fg,
  },
  statLabel: {
    fontSize: 12,
    color: gruvbox.gray,
    marginTop: 2,
  },
  mapContainer: {
    flex: 1,
  },
  mapContent: {
    padding: 16,
  },
  facility: {
    width: 400,
    height: 380,
    position: 'relative',
  },
  grid: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.1,
  },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: gruvbox.fg,
  },
  gridV: {
    width: 1,
    height: '100%',
    top: 0,
    bottom: 0,
    left: undefined,
  },
  room: {
    position: 'absolute',
    borderWidth: 2,
    borderRadius: 12,
    backgroundColor: gruvbox.bgSoft,
    overflow: 'hidden',
  },
  roomLabel: {
    position: 'absolute',
    top: 8,
    left: 8,
    right: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  roomName: {
    color: gruvbox.bg,
    fontSize: 12,
    fontWeight: 'bold',
  },
  roomCount: {
    color: gruvbox.bg,
    fontSize: 12,
    fontWeight: 'bold',
  },
  agent: {
    position: 'absolute',
    alignItems: 'center',
  },
  agentBody: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: gruvbox.bg,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    position: 'absolute',
    bottom: -2,
    right: -2,
    borderWidth: 1,
    borderColor: gruvbox.bg,
  },
  agentName: {
    color: gruvbox.fg,
    fontSize: 10,
    marginTop: 4,
    backgroundColor: gruvbox.bg,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
  },
  cardGame: {
    position: 'absolute',
    width: 50,
    height: 40,
  },
  table: {
    position: 'absolute',
    width: 50,
    height: 30,
    backgroundColor: gruvbox.bgSoft,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: gruvbox.gray,
  },
  card: {
    position: 'absolute',
    width: 12,
    height: 16,
    backgroundColor: gruvbox.fg,
    borderRadius: 2,
    borderWidth: 1,
    borderColor: gruvbox.gray,
    left: 0,
    top: 5,
  },
  billiards: {
    position: 'absolute',
    width: 70,
    height: 50,
  },
  tableSurface: {
    width: 70,
    height: 50,
    backgroundColor: '#2d5016',
    borderRadius: 8,
    borderWidth: 3,
    borderColor: '#1a2f0a',
  },
  pocket: {
    position: 'absolute',
    width: 8,
    height: 8,
    backgroundColor: gruvbox.bg,
    borderRadius: 4,
  },
  ball: {
    width: 10,
    height: 10,
    backgroundColor: gruvbox.red,
    borderRadius: 5,
    position: 'absolute',
    left: 30,
    top: 20,
  },
  infoPanel: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: gruvbox.bgSoft,
    borderTopWidth: 1,
    borderTopColor: gruvbox.gray,
    padding: 16,
  },
  infoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  infoRole: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  infoName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: gruvbox.fg,
  },
  infoRoleText: {
    fontSize: 14,
    color: gruvbox.gray,
  },
  infoStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  infoStatusLabel: {
    color: gruvbox.gray,
    marginRight: 8,
  },
  infoStatusValue: {
    fontWeight: 'bold',
  },
  infoTask: {
    marginBottom: 12,
  },
  infoTaskLabel: {
    color: gruvbox.gray,
    marginBottom: 4,
  },
  infoTaskValue: {
    color: gruvbox.fg,
    fontSize: 14,
  },
  closeBtn: {
    backgroundColor: gruvbox.bg,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  closeBtnText: {
    color: gruvbox.fg,
    fontWeight: 'bold',
  },
});
