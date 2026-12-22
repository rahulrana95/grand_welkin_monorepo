import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { BookOpen, Crown, Download, Mic, Sparkles } from 'lucide-react-native';
import type { LocaleMeta, Palette } from '../theme/tokens';
import type { MainTab } from '../store/useAppStore';

interface Props {
  activeTab: MainTab;
  onSelect: (tab: MainTab) => void;
  palette: Palette;
  locale: LocaleMeta;
}

export function BottomNav({ activeTab, onSelect, palette, locale }: Props) {
  const items: Array<{ key: MainTab; label: string; Icon: typeof Mic; primary?: boolean }> = [
    { key: 'library', label: locale.strings.library, Icon: BookOpen },
    { key: 'import', label: locale.strings.importTab, Icon: Download },
    { key: 'record', label: locale.strings.record, Icon: Mic, primary: true },
    { key: 'ask', label: locale.strings.ask, Icon: Sparkles },
    { key: 'settings', label: locale.strings.pro, Icon: Crown },
  ];

  return (
    <View
      style={{
        flexDirection: locale.rtl ? 'row-reverse' : 'row',
        alignItems: 'center',
        justifyContent: 'space-around',
        paddingTop: 8,
        paddingBottom: 10,
        paddingHorizontal: 6,
        backgroundColor: palette.surface,
        borderTopWidth: 1,
        borderTopColor: palette.border,
      }}
    >
      {items.map(({ key, label, Icon, primary }) => {
        const active = activeTab === key;
        if (primary) {
          return (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityLabel={label}
              onPress={() => onSelect(key)}
              style={{
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: 14,
                paddingVertical: 8,
                borderRadius: 999,
                backgroundColor: active ? palette.record : palette.accent,
                flexDirection: 'row',
                gap: 6,
              }}
            >
              <Icon size={16} color={active ? '#FFFFFF' : palette.accentFg} />
              <Text
                style={{
                  color: active ? '#FFFFFF' : palette.accentFg,
                  fontSize: 12,
                  fontWeight: '700',
                }}
              >
                {label}
              </Text>
            </Pressable>
          );
        }

        return (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityLabel={label}
            onPress={() => onSelect(key)}
            style={{
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 8,
              paddingVertical: 4,
              minWidth: 56,
            }}
          >
            <Icon size={19} color={active ? palette.accent : palette.muted} />
            <Text
              numberOfLines={1}
              style={{
                marginTop: 3,
                fontSize: 11,
                fontWeight: active ? '700' : '500',
                color: active ? palette.accent : palette.muted,
              }}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
