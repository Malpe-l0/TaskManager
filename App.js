import { StatusBar } from 'expo-status-bar';
import { useState, useCallback, useRef, useEffect, useContext, createContext, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  Pressable,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Animated,
  PanResponder,
  TouchableWithoutFeedback,
  Modal,
  ScrollView,
  useColorScheme,
} from 'react-native';
import { SafeAreaView, SafeAreaProvider } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

// ─── Theme ────────────────────────────────────────────────────────────────────

const LIGHT = {
  bg:      '#F9F9F8',
  surface: '#FFFFFF',
  primary: '#1A1A1A',
  secondary: '#6B6B6B',
  accent:  '#3D5AFE',
  done:    '#B0B0B0',
  border:  '#EBEBEB',
  delete:  '#FF3B30',
};

const DARK = {
  bg:      '#1C1C1E',
  surface: '#2C2C2E',
  primary: '#F2F2F7',
  secondary: '#8E8E93',
  accent:  '#5E7BFF',
  done:    '#636366',
  border:  '#38383A',
  delete:  '#FF453A',
};

const ThemeContext = createContext({ colors: LIGHT, isDark: false, toggle: () => {} });
const useTheme = () => useContext(ThemeContext);

// ─── Constants ────────────────────────────────────────────────────────────────

const URGENCY = [
  { key: 'low',    color: '#34C759', label: 'Bassa' },
  { key: 'medium', color: '#FF9F0A', label: 'Media' },
  { key: 'high',   color: '#FF3B30', label: 'Alta'  },
];
const URGENCY_ORDER = { high: 0, medium: 1, low: 2 };

const SORT_MODES = [
  { key: 'none',    label: 'Nessun ordine' },
  { key: 'urgency', label: 'Per importanza' },
  { key: 'date',    label: 'Per scadenza'  },
];

let nextId = 4;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function generateDates() {
  return Array.from({ length: 31 }, (_, i) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + i);
    return d;
  });
}

function formatDate(date) {
  if (!date) return null;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const d = new Date(date); d.setHours(0, 0, 0, 0);
  const diff = Math.round((d - today) / 86400000);
  if (diff === 0) return 'Oggi';
  if (diff === 1) return 'Domani';
  if (diff < 0)  return 'Scaduto';
  return d.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });
}

function sortTasks(tasks, mode) {
  if (mode === 'urgency') {
    return [...tasks].sort((a, b) =>
      (URGENCY_ORDER[a.urgency] ?? 3) - (URGENCY_ORDER[b.urgency] ?? 3)
    );
  }
  if (mode === 'date') {
    return [...tasks].sort((a, b) => {
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return new Date(a.dueDate) - new Date(b.dueDate);
    });
  }
  return tasks;
}

function pressAnim(scale, inVal, outVal) {
  return {
    onPressIn:  () => Animated.timing(scale, { toValue: inVal,  duration: 120, useNativeDriver: true }).start(),
    onPressOut: () => Animated.spring(scale,  { toValue: outVal, friction: 5, tension: 300, useNativeDriver: true }).start(),
  };
}

// ─── CheckBox ─────────────────────────────────────────────────────────────────

function CheckBox({ checked, onToggle }) {
  const { colors } = useTheme();
  const scale = useRef(new Animated.Value(1)).current;

  function handlePress() {
    Animated.sequence([
      Animated.timing(scale, { toValue: 0.82, duration: 100, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 5, tension: 300, useNativeDriver: true }),
    ]).start();
    onToggle();
  }

  return (
    <Pressable onPress={handlePress} hitSlop={12}>
      <Animated.View style={[
        styles.checkbox,
        { borderColor: colors.border },
        checked && { backgroundColor: colors.accent, borderColor: colors.accent },
        { transform: [{ scale }] },
      ]}>
        {checked && <Text style={styles.checkmark}>✓</Text>}
      </Animated.View>
    </Pressable>
  );
}

// ─── Sort Button ──────────────────────────────────────────────────────────────

function SortButton({ sortMode, onCycle }) {
  const { colors } = useTheme();
  const scale        = useRef(new Animated.Value(1)).current;
  const labelOpacity = useRef(new Animated.Value(1)).current;
  const prevMode     = useRef(sortMode);
  const label        = SORT_MODES.find((m) => m.key === sortMode)?.label ?? '';

  useEffect(() => {
    if (prevMode.current !== sortMode) {
      Animated.sequence([
        Animated.timing(labelOpacity, { toValue: 0, duration: 80,  useNativeDriver: true }),
        Animated.timing(labelOpacity, { toValue: 1, duration: 120, useNativeDriver: true }),
      ]).start();
      prevMode.current = sortMode;
    }
  }, [sortMode]);

  return (
    <Pressable
      onPressIn={() =>
        Animated.timing(scale, { toValue: 0.97, duration: 100, useNativeDriver: true }).start()
      }
      onPressOut={() =>
        Animated.spring(scale, { toValue: 1, friction: 8, tension: 400, useNativeDriver: true }).start()
      }
      onPress={onCycle}
    >
      <Animated.View style={[
        styles.sortButton,
        { backgroundColor: colors.surface, borderColor: colors.border, transform: [{ scale }] },
      ]}>
        <View style={styles.sortIconLines}>
          <View style={[styles.sortLine, { width: 16, backgroundColor: colors.secondary }]} />
          <View style={[styles.sortLine, { width: 11, backgroundColor: colors.secondary }]} />
          <View style={[styles.sortLine, { width: 6,  backgroundColor: colors.secondary }]} />
        </View>
        <Animated.Text style={[styles.sortLabel, { color: colors.primary, opacity: labelOpacity }]}>
          {label}
        </Animated.Text>
      </Animated.View>
    </Pressable>
  );
}

// ─── Theme Toggle Button ──────────────────────────────────────────────────────

function ThemeToggle() {
  const { colors, isDark, toggle } = useTheme();
  const scale      = useRef(new Animated.Value(1)).current;
  const darkOpacity  = useRef(new Animated.Value(isDark ? 1 : 0)).current;
  const lightOpacity = useRef(new Animated.Value(isDark ? 0 : 1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(darkOpacity,  { toValue: isDark ? 1 : 0, duration: 150, useNativeDriver: true }),
      Animated.timing(lightOpacity, { toValue: isDark ? 0 : 1, duration: 150, useNativeDriver: true }),
    ]).start();
  }, [isDark]);

  return (
    <Pressable
      onPressIn={() =>
        Animated.timing(scale, { toValue: 0.97, duration: 100, useNativeDriver: true }).start()
      }
      onPressOut={() =>
        Animated.spring(scale, { toValue: 1, friction: 8, tension: 400, useNativeDriver: true }).start()
      }
      onPress={toggle}
      hitSlop={12}
    >
      <Animated.View style={[
        styles.themeToggle,
        { backgroundColor: colors.surface, borderColor: colors.border },
        { transform: [{ scale }] },
      ]}>
        <View style={styles.themeIconWrapper}>
          <Animated.Text style={[styles.themeIcon, { opacity: lightOpacity, position: 'absolute', color: colors.primary }]}>☾</Animated.Text>
          <Animated.View style={{ opacity: darkOpacity, position: 'absolute' }}>
            <Svg width={24} height={24} viewBox="0 0 50 50" fill={colors.primary}>
              <Path d="M 24.90625 3.96875 C 24.863281 3.976563 24.820313 3.988281 24.78125 4 C 24.316406 4.105469 23.988281 4.523438 24 5 L 24 11 C 23.996094 11.359375 24.183594 11.695313 24.496094 11.878906 C 24.808594 12.058594 25.191406 12.058594 25.503906 11.878906 C 25.816406 11.695313 26.003906 11.359375 26 11 L 26 5 C 26.011719 4.710938 25.894531 4.433594 25.6875 4.238281 C 25.476563 4.039063 25.191406 3.941406 24.90625 3.96875 Z M 10.65625 9.84375 C 10.28125 9.910156 9.980469 10.183594 9.875 10.546875 C 9.769531 10.914063 9.878906 11.304688 10.15625 11.5625 L 14.40625 15.8125 C 14.648438 16.109375 15.035156 16.246094 15.410156 16.160156 C 15.78125 16.074219 16.074219 15.78125 16.160156 15.410156 C 16.246094 15.035156 16.109375 14.648438 15.8125 14.40625 L 11.5625 10.15625 C 11.355469 9.933594 11.054688 9.820313 10.75 9.84375 C 10.71875 9.84375 10.6875 9.84375 10.65625 9.84375 Z M 39.03125 9.84375 C 38.804688 9.875 38.59375 9.988281 38.4375 10.15625 L 34.1875 14.40625 C 33.890625 14.648438 33.753906 15.035156 33.839844 15.410156 C 33.925781 15.78125 34.21875 16.074219 34.589844 16.160156 C 34.964844 16.246094 35.351563 16.109375 35.59375 15.8125 L 39.84375 11.5625 C 40.15625 11.265625 40.246094 10.800781 40.0625 10.410156 C 39.875 10.015625 39.460938 9.789063 39.03125 9.84375 Z M 25 15 C 19.484375 15 15 19.484375 15 25 C 15 30.515625 19.484375 35 25 35 C 30.515625 35 35 30.515625 35 25 C 35 19.484375 30.515625 15 25 15 Z M 4.71875 24 C 4.167969 24.078125 3.78125 24.589844 3.859375 25.140625 C 3.9375 25.691406 4.449219 26.078125 5 26 L 11 26 C 11.359375 26.003906 11.695313 25.816406 11.878906 25.503906 C 12.058594 25.191406 12.058594 24.808594 11.878906 24.496094 C 11.695313 24.183594 11.359375 23.996094 11 24 L 5 24 C 4.96875 24 4.9375 24 4.90625 24 C 4.875 24 4.84375 24 4.8125 24 C 4.78125 24 4.75 24 4.71875 24 Z M 38.71875 24 C 38.167969 24.078125 37.78125 24.589844 37.859375 25.140625 C 37.9375 25.691406 38.449219 26.078125 39 26 L 45 26 C 45.359375 26.003906 45.695313 25.816406 45.878906 25.503906 C 46.058594 25.191406 46.058594 24.808594 45.878906 24.496094 C 45.695313 24.183594 45.359375 23.996094 45 24 L 39 24 C 38.96875 24 38.9375 24 38.90625 24 C 38.875 24 38.84375 24 38.8125 24 C 38.78125 24 38.75 24 38.71875 24 Z M 15 33.875 C 14.773438 33.90625 14.5625 34.019531 14.40625 34.1875 L 10.15625 38.4375 C 9.859375 38.679688 9.722656 39.066406 9.808594 39.441406 C 9.894531 39.8125 10.1875 40.105469 10.558594 40.191406 C 10.933594 40.277344 11.320313 40.140625 11.5625 39.84375 L 15.8125 35.59375 C 16.109375 35.308594 16.199219 34.867188 16.039063 34.488281 C 15.882813 34.109375 15.503906 33.867188 15.09375 33.875 C 15.0625 33.875 15.03125 33.875 15 33.875 Z M 34.6875 33.875 C 34.3125 33.941406 34.011719 34.214844 33.90625 34.578125 C 33.800781 34.945313 33.910156 35.335938 34.1875 35.59375 L 38.4375 39.84375 C 38.679688 40.140625 39.066406 40.277344 39.441406 40.191406 C 39.8125 40.105469 40.105469 39.8125 40.191406 39.441406 C 40.277344 39.066406 40.140625 38.679688 39.84375 38.4375 L 35.59375 34.1875 C 35.40625 33.988281 35.148438 33.878906 34.875 33.875 C 34.84375 33.875 34.8125 33.875 34.78125 33.875 C 34.75 33.875 34.71875 33.875 34.6875 33.875 Z M 24.90625 37.96875 C 24.863281 37.976563 24.820313 37.988281 24.78125 38 C 24.316406 38.105469 23.988281 38.523438 24 39 L 24 45 C 23.996094 45.359375 24.183594 45.695313 24.496094 45.878906 C 24.808594 46.058594 25.191406 46.058594 25.503906 45.878906 C 25.816406 45.695313 26.003906 45.359375 26 45 L 26 39 C 26.011719 38.710938 25.894531 38.433594 25.6875 38.238281 C 25.476563 38.039063 25.191406 37.941406 24.90625 37.96875 Z" />
            </Svg>
          </Animated.View>
        </View>
      </Animated.View>
    </Pressable>
  );
}

// ─── Category Tabs ────────────────────────────────────────────────────────────

function CategoryTabs({ categories, activeId, onSelect, onEditPress }) {
  const { colors, isDark } = useTheme();
  const layouts = useRef({});
  const pillX   = useRef(new Animated.Value(0)).current;
  const pillW   = useRef(new Animated.Value(0)).current;
  const hasInit = useRef(false);

  function movePill(id, animate) {
    const l = layouts.current[id];
    if (!l) return;
    if (!animate || !hasInit.current) {
      pillX.setValue(l.x);
      pillW.setValue(l.width);
      hasInit.current = true;
      return;
    }
    Animated.parallel([
      Animated.spring(pillX, { toValue: l.x,    friction: 8, tension: 500, useNativeDriver: false }),
      Animated.spring(pillW, { toValue: l.width, friction: 8, tension: 500, useNativeDriver: false }),
    ]).start();
  }

  useEffect(() => { movePill(activeId, true); }, [activeId]);

  useEffect(() => {
    hasInit.current = false;
    layouts.current = {};
  }, [categories.length]);

  return (
    <View style={styles.tabsRow}>
      <View style={[styles.tabsContainer, { backgroundColor: isDark ? '#2C2C2E' : '#E5E5EA' }]}>
        <Animated.View style={[
          styles.tabPill,
          {
            backgroundColor: isDark ? '#48484A' : '#FFFFFF',
            transform: [{ translateX: pillX }],
            width: pillW,
          },
        ]} />
        {categories.map((cat) => (
          <Pressable
            key={cat.id}
            onPress={() => onSelect(cat.id)}
            onLayout={(e) => {
              layouts.current[cat.id] = e.nativeEvent.layout;
              if (cat.id === activeId) movePill(activeId, false);
            }}
            style={styles.tabItem}
          >
            <Text style={[
              styles.tabText,
              { color: cat.id === activeId ? colors.primary : colors.secondary },
              cat.id === activeId && { fontWeight: '600' },
            ]}>
              {cat.name}
            </Text>
          </Pressable>
        ))}
      </View>
      <Pressable
        onPress={onEditPress}
        hitSlop={8}
        style={[styles.tabEditBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        <Text style={{ fontSize: 18, color: colors.secondary }}>⋯</Text>
      </Pressable>
    </View>
  );
}

// ─── Category Edit Modal ──────────────────────────────────────────────────────

function CategoryEditModal({ visible, categories, onClose, onUpdate }) {
  const { colors } = useTheme();
  const [local, setLocal]     = useState(categories);
  const [mounted, setMounted] = useState(false);
  const slideY          = useRef(new Animated.Value(500)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setLocal(categories);
      setMounted(true);
      Animated.parallel([
        Animated.timing(slideY,          { toValue: 0,   duration: 300, useNativeDriver: true }),
        Animated.timing(backdropOpacity, { toValue: 1,   duration: 200, useNativeDriver: true }),
      ]).start();
    } else if (mounted) {
      Animated.parallel([
        Animated.timing(slideY,          { toValue: 500, duration: 200, useNativeDriver: true }),
        Animated.timing(backdropOpacity, { toValue: 0,   duration: 150, useNativeDriver: true }),
      ]).start(() => setMounted(false));
    }
  }, [visible]);

  function save() {
    const valid = local.filter((c) => c.name.trim().length > 0);
    onUpdate(valid.length ? valid : categories);
    onClose();
  }

  if (!mounted) return null;

  return (
    <Modal transparent animationType="none" visible={mounted}>
      <TouchableWithoutFeedback onPress={save}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: backdropOpacity }]} />
      </TouchableWithoutFeedback>

      <Animated.View style={[styles.sheet, { backgroundColor: colors.surface, transform: [{ translateY: slideY }] }]}>
        <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
        <View style={styles.catSheetHeader}>
          <Text style={[styles.sheetTitle, { color: colors.primary }]}>Categorie</Text>
          <Pressable onPress={save} hitSlop={12}>
            <Text style={[styles.catDoneText, { color: colors.accent }]}>Fine</Text>
          </Pressable>
        </View>

        {local.map((cat) => (
          <View key={cat.id} style={[styles.catRow, { borderBottomColor: colors.border }]}>
            <TextInput
              style={[styles.catInput, { color: colors.primary }]}
              value={cat.name}
              onChangeText={(v) => setLocal((prev) => prev.map((c) => (c.id === cat.id ? { ...c, name: v } : c)))}
              maxLength={20}
              selectTextOnFocus
              placeholder="Nome categoria"
              placeholderTextColor={colors.done}
            />
            {local.length > 1 && (
              <Pressable onPress={() => setLocal((prev) => prev.filter((c) => c.id !== cat.id))} hitSlop={12}>
                <Text style={[styles.catDeleteIcon, { color: colors.delete }]}>−</Text>
              </Pressable>
            )}
          </View>
        ))}

        {local.length < 4 && (
          <Pressable onPress={() => setLocal((prev) => [...prev, { id: String(Date.now()), name: '' }])} style={styles.catAddRow}>
            <Text style={[styles.catAddText, { color: colors.accent }]}>+ Aggiungi categoria</Text>
          </Pressable>
        )}
      </Animated.View>
    </Modal>
  );
}

// ─── Date Picker Modal ────────────────────────────────────────────────────────

function DatePickerModal({ visible, selected, onSelect, onClose }) {
  const { colors } = useTheme();
  const [mounted, setMounted] = useState(false);
  const slideY          = useRef(new Animated.Value(500)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const dates           = useRef(generateDates()).current;

  useEffect(() => {
    if (visible) {
      setMounted(true);
      Animated.parallel([
        Animated.timing(slideY,          { toValue: 0, duration: 300, useNativeDriver: true }),
        Animated.timing(backdropOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();
    } else if (mounted) {
      Animated.parallel([
        Animated.timing(slideY,          { toValue: 500, duration: 200, useNativeDriver: true }),
        Animated.timing(backdropOpacity, { toValue: 0,   duration: 150, useNativeDriver: true }),
      ]).start(() => setMounted(false));
    }
  }, [visible]);

  if (!mounted) return null;

  return (
    <Modal transparent animationType="none" visible={mounted}>
      <TouchableWithoutFeedback onPress={onClose}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: backdropOpacity }]} />
      </TouchableWithoutFeedback>

      <Animated.View style={[
        styles.sheet,
        { backgroundColor: colors.surface, transform: [{ translateY: slideY }] },
      ]}>
        <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
        <Text style={[styles.sheetTitle, { color: colors.primary }]}>Scegli scadenza</Text>

        <ScrollView showsVerticalScrollIndicator={false} style={styles.dateList}>
          <DateOption
            label="Nessuna scadenza"
            sublabel={null}
            selected={selected === null}
            color={colors.secondary}
            onPress={() => { onSelect(null); onClose(); }}
          />
          {dates.map((d) => {
            const iso   = d.toISOString();
            const label = formatDate(iso);
            const sub   = d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
            return (
              <DateOption
                key={iso}
                label={label}
                sublabel={label === 'Oggi' || label === 'Domani' ? sub : null}
                selected={selected && new Date(selected).toDateString() === d.toDateString()}
                color={colors.accent}
                onPress={() => { onSelect(d.toISOString()); onClose(); }}
              />
            );
          })}
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

function DateOption({ label, sublabel, selected, color, onPress }) {
  const { colors } = useTheme();
  const scale = useRef(new Animated.Value(1)).current;
  return (
    <Pressable {...pressAnim(scale, 0.97, 1)} onPress={onPress}>
      <Animated.View style={[
        styles.dateOption,
        selected && { backgroundColor: color + '18' },
        { transform: [{ scale }] },
      ]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.dateOptionLabel, { color: colors.primary }, selected && { color, fontWeight: '600' }]}>{label}</Text>
          {sublabel && <Text style={[styles.dateOptionSub, { color: colors.secondary }]}>{sublabel}</Text>}
        </View>
        {selected && <Text style={[styles.dateOptionCheck, { color }]}>✓</Text>}
      </Animated.View>
    </Pressable>
  );
}

// ─── Task Item ────────────────────────────────────────────────────────────────

function TaskItem({ task, onToggle, onDelete, index }) {
  const { colors } = useTheme();
  const pressScale = useRef(new Animated.Value(1)).current;
  const translateX  = useRef(new Animated.Value(0)).current;
  const opacity     = useRef(new Animated.Value(0)).current;
  const translateY  = useRef(new Animated.Value(10)).current;
  const dragX       = useRef(0);

  translateX.addListener(({ value }) => { dragX.current = value; });

  const deleteOpacity = translateX.interpolate({
    inputRange: [-80, 0], outputRange: [1, 0], extrapolate: 'clamp',
  });

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity,    { toValue: 1, duration: 280, delay: index * 50, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 280, delay: index * 50, useNativeDriver: true }),
    ]).start();
  }, []);

  function dismiss() {
    Animated.parallel([
      Animated.timing(opacity,    { toValue: 0,    duration: 200, useNativeDriver: true }),
      Animated.timing(translateX, { toValue: -420, duration: 250, useNativeDriver: true }),
    ]).start(() => onDelete(task.id));
  }

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderMove: (_, g) => translateX.setValue(g.dx > 0 ? g.dx * 0.12 : g.dx),
      onPanResponderRelease: (_, g) => {
        if (dragX.current < -80 || g.vx < -0.5) {
          dismiss();
        } else {
          Animated.spring(translateX, { toValue: 0, friction: 6, tension: 300, useNativeDriver: true }).start();
        }
      },
    })
  ).current;

  const urgencyColor = URGENCY.find((u) => u.key === task.urgency)?.color ?? 'transparent';
  const dateLabel    = task.dueDate ? formatDate(task.dueDate) : null;
  const isOverdue    = task.dueDate && new Date(task.dueDate) < new Date() && !task.done;

  return (
    <Animated.View style={[styles.taskWrapper, { opacity, transform: [{ translateY }] }]}>
      <View style={styles.deleteHint}>
        <Animated.Text style={[styles.deleteText, { color: colors.delete, opacity: deleteOpacity }]}>Elimina</Animated.Text>
      </View>

      <Pressable {...pressAnim(pressScale, 0.97, 1)}>
        <Animated.View
          {...panResponder.panHandlers}
          style={[
            styles.taskItem,
            {
              backgroundColor: colors.surface,
              borderLeftColor: urgencyColor,
              transform: [{ translateX }, { scale: pressScale }],
              opacity,
            },
          ]}
        >
          <CheckBox checked={task.done} onToggle={() => onToggle(task.id)} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.taskText, { color: colors.primary }, task.done && { color: colors.done, textDecorationLine: 'line-through' }]} numberOfLines={2}>
              {task.text}
            </Text>
            {dateLabel && (
              <Text style={[styles.taskDate, { color: colors.secondary }, isOverdue && { color: colors.delete }]}>
                {isOverdue ? '⚠ ' : '◷ '}{dateLabel}
              </Text>
            )}
          </View>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

// ─── Urgency Picker ───────────────────────────────────────────────────────────

function UrgencyPicker({ visible, selected, onSelect, onClose }) {
  const { colors } = useTheme();
  const pickerScale   = useRef(new Animated.Value(0.95)).current;
  const pickerOpacity = useRef(new Animated.Value(0)).current;
  const optionAnims   = useRef(URGENCY.map(() => new Animated.Value(0))).current;
  const isOpen        = useRef(false);

  if (visible && !isOpen.current) {
    isOpen.current = true;
    Animated.parallel([
      Animated.timing(pickerScale,   { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.timing(pickerOpacity, { toValue: 1, duration: 180, useNativeDriver: true }),
    ]).start();
    URGENCY.forEach((_, i) =>
      Animated.timing(optionAnims[i], { toValue: 1, duration: 160, delay: i * 40, useNativeDriver: true }).start()
    );
  }
  if (!visible && isOpen.current) {
    isOpen.current = false;
    Animated.parallel([
      Animated.timing(pickerScale,   { toValue: 0.95, duration: 120, useNativeDriver: true }),
      Animated.timing(pickerOpacity, { toValue: 0,    duration: 120, useNativeDriver: true }),
    ]).start();
    optionAnims.forEach((a) => a.setValue(0));
  }

  return (
    <>
      {visible && (
        <TouchableWithoutFeedback onPress={onClose}>
          <View style={StyleSheet.absoluteFill} />
        </TouchableWithoutFeedback>
      )}
      <Animated.View
        pointerEvents={visible ? 'auto' : 'none'}
        style={[styles.picker, {
          backgroundColor: colors.surface,
          opacity: pickerOpacity,
          transform: [
            { scale: pickerScale },
            { translateY: pickerScale.interpolate({ inputRange: [0.95, 1], outputRange: [8, 0] }) },
          ],
        }]}
      >
        {URGENCY.map((level, i) => {
          const optStyle = {
            opacity: optionAnims[i],
            transform: [{ translateY: optionAnims[i].interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }],
          };
          return <UrgencyOption key={level.key} level={level} selected={selected} onSelect={onSelect} animStyle={optStyle} />;
        })}
      </Animated.View>
    </>
  );
}

function UrgencyOption({ level, selected, onSelect, animStyle }) {
  const { colors } = useTheme();
  const optScale = useRef(new Animated.Value(1)).current;
  return (
    <Pressable {...pressAnim(optScale, 0.88, 1)} onPress={() => onSelect(level.key)}>
      <Animated.View style={[styles.optionRow, animStyle, { transform: [...(animStyle.transform ?? []), { scale: optScale }] }]}>
        <View style={[styles.optionDot, { backgroundColor: level.color }]} />
        <Text style={[styles.optionLabel, { color: colors.secondary }, selected === level.key && { color: colors.primary, fontWeight: '600' }]}>{level.label}</Text>
        {selected === level.key && <Text style={[styles.optionCheck, { color: level.color }]}>✓</Text>}
      </Animated.View>
    </Pressable>
  );
}

// ─── Add Task Bar ─────────────────────────────────────────────────────────────

function AddTaskBar({ onAdd }) {
  const { colors } = useTheme();
  const [text, setText]             = useState('');
  const [urgency, setUrgency]       = useState('low');
  const [dueDate, setDueDate]       = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [dateOpen, setDateOpen]     = useState(false);

  const buttonScale = useRef(new Animated.Value(1)).current;
  const dotScale    = useRef(new Animated.Value(1)).current;
  const dateScale   = useRef(new Animated.Value(1)).current;
  const hasText     = text.trim().length > 0;
  const urgencyColor = URGENCY.find((u) => u.key === urgency)?.color ?? '#34C759';

  function handleDotPress() {
    Animated.sequence([
      Animated.timing(dotScale, { toValue: 0.85, duration: 100, useNativeDriver: true }),
      Animated.spring(dotScale, { toValue: 1, friction: 5, tension: 300, useNativeDriver: true }),
    ]).start();
    setPickerOpen((v) => !v);
  }

  function handleSelectUrgency(key) {
    setUrgency(key);
    Animated.sequence([
      Animated.timing(dotScale, { toValue: 1.2, duration: 120, useNativeDriver: true }),
      Animated.spring(dotScale, { toValue: 1,   friction: 5, tension: 300, useNativeDriver: true }),
    ]).start();
    setPickerOpen(false);
  }

  function handleAdd() {
    if (!hasText) return;
    onAdd(text.trim(), urgency, dueDate);
    setText('');
    setUrgency('low');
    setDueDate(null);
  }

  return (
    <View style={styles.addBarWrapper}>
      <UrgencyPicker
        visible={pickerOpen}
        selected={urgency}
        onSelect={handleSelectUrgency}
        onClose={() => setPickerOpen(false)}
      />

      <DatePickerModal
        visible={dateOpen}
        selected={dueDate}
        onSelect={setDueDate}
        onClose={() => setDateOpen(false)}
      />

      <View style={[styles.addBar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
        <Pressable onPress={handleDotPress} hitSlop={10}>
          <Animated.View style={[styles.urgencyDot, { backgroundColor: urgencyColor, transform: [{ scale: dotScale }] }]} />
        </Pressable>

        <TextInput
          style={[styles.input, { color: colors.primary, backgroundColor: colors.bg }]}
          placeholder="Aggiungi un task…"
          placeholderTextColor={colors.done}
          value={text}
          onChangeText={setText}
          onSubmitEditing={handleAdd}
          returnKeyType="done"
          blurOnSubmit={false}
        />

        <Pressable {...pressAnim(dateScale, 0.93, 1)} onPress={() => setDateOpen(true)}>
          <Animated.View style={[
            styles.dateButton,
            { backgroundColor: dueDate ? colors.accent : colors.bg },
            { transform: [{ scale: dateScale }] },
          ]}>
            <Text style={[styles.dateButtonText, { color: dueDate ? '#fff' : colors.secondary }]}>
              {dueDate ? formatDate(dueDate) : '◷'}
            </Text>
          </Animated.View>
        </Pressable>

        <Pressable
          {...pressAnim(buttonScale, 0.93, 1)}
          onPressIn={() => { if (!hasText) return; Animated.timing(buttonScale, { toValue: 0.93, duration: 120, useNativeDriver: true }).start(); }}
          onPress={handleAdd}
        >
          <Animated.View style={[styles.addButton, { backgroundColor: colors.accent, transform: [{ scale: buttonScale }], opacity: hasText ? 1 : 0.4 }]}>
            <Text style={styles.addButtonText}>Add</Text>
          </Animated.View>
        </Pressable>
      </View>
    </View>
  );
}

// ─── App ──────────────────────────────────────────────────────────────────────

export default function App() {
  const systemScheme = useColorScheme();
  const [isDark, setIsDark] = useState(systemScheme === 'dark');
  const colors = isDark ? DARK : LIGHT;

  const [categories, setCategories] = useState([
    { id: '1', name: 'Personale' },
    { id: '2', name: 'Lavoro' },
  ]);
  const [activeCategory, setActiveCategory] = useState('1');
  const [editCatsOpen, setEditCatsOpen] = useState(false);

  const [tasks, setTasks] = useState([
    { id: 1, text: 'Review design tokens',      done: false, urgency: 'low',    dueDate: null,                                                          category: '1' },
    { id: 2, text: 'Write animation tests',      done: false, urgency: 'medium', dueDate: new Date(Date.now() + 86400000).toISOString(),                 category: '2' },
    { id: 3, text: 'Polish the onboarding flow', done: false, urgency: 'high',   dueDate: new Date().toISOString(),                                      category: '1' },
  ]);
  const [sortMode, setSortMode] = useState('none');

  const filteredTasks = tasks.filter((t) => t.category === activeCategory);
  const sortedTasks   = sortTasks(filteredTasks, sortMode);

  function cycleSortMode() {
    const idx = SORT_MODES.findIndex((m) => m.key === sortMode);
    setSortMode(SORT_MODES[(idx + 1) % SORT_MODES.length].key);
  }

  const addTask = useCallback((text, urgency, dueDate) => {
    setTasks((prev) => [{ id: nextId++, text, done: false, urgency, dueDate, category: activeCategory }, ...prev]);
  }, [activeCategory]);

  const toggleTask = useCallback((id) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  }, []);

  const deleteTask = useCallback((id) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }, []);

  function handleUpdateCategories(newCats) {
    setCategories(newCats);
    if (!newCats.find((c) => c.id === activeCategory)) {
      setActiveCategory(newCats[0]?.id ?? newCats[0]?.id);
    }
  }

  return (
    <SafeAreaProvider>
    <ThemeContext.Provider value={{ colors, isDark, toggle: () => setIsDark((v) => !v) }}>
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>

          <View style={styles.header}>
            <View style={styles.headerTop}>
              <Text style={[styles.title, { color: colors.primary }]}>Tasks</Text>
              <Text style={[styles.subtitle, { color: colors.secondary }]}>{filteredTasks.filter((t) => !t.done).length} rimanenti</Text>
              <ThemeToggle />
            </View>
            <CategoryTabs
              categories={categories}
              activeId={activeCategory}
              onSelect={setActiveCategory}
              onEditPress={() => setEditCatsOpen(true)}
            />
            <SortButton sortMode={sortMode} onCycle={cycleSortMode} />
          </View>

          <CategoryEditModal
            visible={editCatsOpen}
            categories={categories}
            onClose={() => setEditCatsOpen(false)}
            onUpdate={handleUpdateCategories}
          />

          <FlatList
            data={sortedTasks}
            keyExtractor={(t) => String(t.id)}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item, index }) => (
              <TaskItem task={item} index={index} onToggle={toggleTask} onDelete={deleteTask} />
            )}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Text style={[styles.emptyText, { color: colors.secondary }]}>Nessun task. Aggiungine uno sotto.</Text>
              </View>
            }
          />

          <AddTaskBar onAdd={addTask} />
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemeContext.Provider>
    </SafeAreaProvider>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: { flex: 1 },

  header:    { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 12, gap: 10 },
  headerTop: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  title:     { fontSize: 34, fontWeight: '700', letterSpacing: -0.5 },
  subtitle:  { fontSize: 15, flex: 1 },

  tabsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tabsContainer: {
    flex: 1, flexDirection: 'row', borderRadius: 22, padding: 3,
    position: 'relative', overflow: 'hidden',
  },
  tabPill: {
    position: 'absolute', top: 3, bottom: 3, borderRadius: 19,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.10, shadowRadius: 3, elevation: 2,
  },
  tabItem: { flex: 1, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  tabText:  { fontSize: 13, letterSpacing: -0.1 },
  tabEditBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },

  catSheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 8 },
  catDoneText:    { fontSize: 16, fontWeight: '600' },
  catRow:         { flexDirection: 'row', alignItems: 'center', marginHorizontal: 20, borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 4 },
  catInput:       { flex: 1, fontSize: 16, paddingVertical: 13 },
  catDeleteIcon:  { fontSize: 26, fontWeight: '300', paddingHorizontal: 8, lineHeight: 30 },
  catAddRow:      { marginHorizontal: 20, paddingVertical: 16 },
  catAddText:     { fontSize: 15, fontWeight: '500' },

  themeToggle: {
    width: 34, height: 34, borderRadius: 17,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, marginLeft: 4,
  },
  themeIconWrapper: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  themeIcon: { fontSize: 18, lineHeight: 20 },

  sortButton: {
    flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start',
    borderRadius: 20, paddingVertical: 7, paddingHorizontal: 14,
    borderWidth: 1,
  },
  sortIconLines: { gap: 3, justifyContent: 'center' },
  sortLine:      { height: 1.5, borderRadius: 1 },
  sortLabel:     { fontSize: 13, fontWeight: '500' },

  list: { paddingHorizontal: 16, paddingBottom: 16 },

  taskWrapper: { marginBottom: 8, position: 'relative' },
  deleteHint:  { position: 'absolute', right: 20, top: 0, bottom: 0, justifyContent: 'center' },
  deleteText:  { fontSize: 13, fontWeight: '600' },

  taskItem: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: 14, paddingVertical: 14, paddingHorizontal: 16, gap: 12,
    borderLeftWidth: 4,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  checkbox:  { width: 24, height: 24, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  checkmark: { color: '#fff', fontSize: 13, fontWeight: '700', lineHeight: 15 },
  taskText:  { fontSize: 16, lineHeight: 22 },
  taskDate:  { fontSize: 12, marginTop: 3 },

  empty:     { alignItems: 'center', paddingTop: 60 },
  emptyText: { fontSize: 15 },

  addBarWrapper: { position: 'relative' },
  addBar: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 12,
    borderTopWidth: 1, gap: 8,
  },
  urgencyDot:     { width: 22, height: 22, borderRadius: 11 },
  input:          { flex: 1, fontSize: 15, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 12 },
  dateButton:     { paddingVertical: 9, paddingHorizontal: 12, borderRadius: 12 },
  dateButtonText: { fontSize: 13, fontWeight: '500' },
  addButton:      { paddingVertical: 9, paddingHorizontal: 18, borderRadius: 12 },
  addButtonText:  { color: '#fff', fontSize: 15, fontWeight: '600' },

  picker: {
    position: 'absolute', bottom: '100%', left: 16, marginBottom: 8,
    borderRadius: 14, paddingVertical: 6, paddingHorizontal: 4,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12, shadowRadius: 16, elevation: 8,
    zIndex: 10, minWidth: 150,
  },
  optionRow:  { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 12, gap: 10, borderRadius: 10 },
  optionDot:  { width: 12, height: 12, borderRadius: 6 },
  optionLabel: { fontSize: 15, flex: 1 },
  optionCheck: { fontSize: 13, fontWeight: '700' },

  backdrop: { backgroundColor: 'rgba(0,0,0,0.3)' },
  sheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    borderTopLeftRadius: 20, borderTopRightRadius: 20,
    paddingBottom: 40, maxHeight: '70%',
  },
  sheetHandle:     { width: 36, height: 4, borderRadius: 2, alignSelf: 'center', marginTop: 12, marginBottom: 8 },
  sheetTitle:      { fontSize: 17, fontWeight: '600', paddingHorizontal: 20, paddingBottom: 8 },
  dateList:        { paddingHorizontal: 12 },
  dateOption:      { paddingVertical: 13, paddingHorizontal: 12, borderRadius: 12, flexDirection: 'row', alignItems: 'center' },
  dateOptionLabel: { fontSize: 16 },
  dateOptionSub:   { fontSize: 13, marginTop: 1 },
  dateOptionCheck: { fontSize: 14, fontWeight: '700' },
});
