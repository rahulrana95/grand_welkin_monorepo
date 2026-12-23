import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Mic, Sparkles, Upload } from 'lucide-react-native';
import type { LocaleMeta, Palette } from '../theme/tokens';
import type { MainTab } from '../store/useAppStore';

interface Props {
  activeTab: MainTab;
  onSelect: (tab: MainTab) => void;
  palette: Palette;
  locale: LocaleMeta;
}

/**
 * Exact 1.2 Bottom Navigation Bar from approved design mocks:
 * Import (left) · Floating Coral-Red Circular Mic FAB (center) · Ask all (right)
 */
export function BottomNav({ activeTab, onSelect, palette, locale }: Props) {
  return (
    <View
      style={{
        flexDirection: locale.rtl ? 'row-reverse' : 'row',
        alignItems: 'center',
        justifyContent: 'space-around',
        paddingTop: 10,
        paddingBottom: 12,
        paddingHorizontal: 18,
        backgroundColor: palette.surface,
        borderTopWidth: 1,
        borderTopColor: palette.border,
      }}
    >
      <Pressable
        accessibilityRole="tab"
        accessibilityLabel={locale.strings.importTab}
        onPress={() => onSelect(activeTab === 'import' ? 'library' : 'import')}
        style={{ alignItems: 'center', gap: 4, minWidth: 64 }}
      >
        <Upload size={19} color={activeTab === 'import' ? palette.accent : palette.muted} />
        <Text
          style={{
            fontSize: 11,
            fontWeight: activeTab === 'import' ? '600' : '400',
            color: activeTab === 'import' ? palette.accent : palette.muted,
          }}
        >
          {locale.strings.importTab}
        </Text>
      </Pressable>

      <Pressable
        accessibilityRole="tab"
        accessibilityLabel={locale.strings.record}
        onPress={() => onSelect('record')}
        style={{
          width: 56,
          height: 56,
          marginTop: -28,
          borderRadius: 999,
          backgroundColor: palette.record,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 4,
          borderColor: palette.surface,
          shadowColor: palette.record,
          shadowOpacity: 0.35,
          shadowRadius: 10,
          elevation: 6,
        }}
      >
        <Mic size={22} color="#FFFFFF" />
      </Pressable>

      <Pressable
        accessibilityRole="tab"
        accessibilityLabel="Ask all"
        onPress={() => onSelect(activeTab === 'ask' ? 'library' : 'ask')}
        style={{ alignItems: 'center', gap: 4, minWidth: 64 }}
      >
        <Sparkles size={19} color={activeTab === 'ask' ? palette.accent : palette.muted} />
        <Text
          style={{
            fontSize: 11,
            fontWeight: activeTab === 'ask' ? '600' : '400',
            color: activeTab === 'ask' ? palette.accent : palette.muted,
          }}
        >
          Ask all
        </Text>
      </Pressable>
    </View>
  );
}
