import { ReactNode } from "react";
import {
  useColorScheme,
  Text,
  Pressable,
  View,
  ScrollView,
  TextInput,
  TextInputProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft, ArrowRight } from "lucide-react-native";
import { router } from "expo-router";
export function usePalette() {
  const dark = useColorScheme() === "dark";
  return {
    dark,
    bg: dark ? "#0B1020" : "#F8FAFC",
    ink: dark ? "#F8FAFC" : "#0B1020",
    muted: dark ? "#B2BDD5" : "#485674",
    line: dark ? "#34405B" : "#CBD3E3",
    accent: dark ? "#22D3EE" : "#4F46E5",
  };
}
export function Page({
  children,
  back = false,
}: {
  children: ReactNode;
  back?: boolean;
}) {
  const p = usePalette();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: p.bg }}>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
      >
        <View
          className="w-full max-w-lg self-center flex-1 px-6 py-5"
          style={{ gap: 16 }}
        >
          {back && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              style={{ width: 48, height: 48, justifyContent: "center" }}
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace("/")
              }
            >
              <ArrowLeft color={p.ink} />
            </Pressable>
          )}
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
export function Copy({
  children,
  title = false,
}: {
  children: ReactNode;
  title?: boolean;
}) {
  const p = usePalette();
  return (
    <Text
      accessibilityRole={title ? "header" : undefined}
      style={{
        fontFamily: title ? "Bold" : "Regular",
        fontSize: title ? 34 : 16,
        lineHeight: title ? 42 : 24,
        color: title ? p.ink : p.muted,
      }}
    >
      {children}
    </Text>
  );
}
export function Action({
  label,
  onPress,
  secondary = false,
}: {
  label: string;
  onPress?: () => void;
  secondary?: boolean;
}) {
  const p = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={!onPress}
      accessibilityState={{ disabled: !onPress }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 56,
        padding: 12,
        borderRadius: 16,
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "row",
        gap: 10,
        backgroundColor: secondary
          ? "transparent"
          : onPress
            ? "#4F46E5"
            : "#56617A",
        borderColor: p.line,
        borderWidth: secondary ? 1 : 0,
        opacity: pressed ? 0.75 : 1,
      })}
    >
      <Text
        style={{
          fontFamily: "Semi",
          fontSize: 16,
          color: secondary ? p.ink : "white",
        }}
      >
        {label}
      </Text>
      {!secondary && onPress && <ArrowRight color="white" size={20} />}
    </Pressable>
  );
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const p = usePalette();
  return (
    <View style={{ gap: 6 }}>
      <Copy>{label}</Copy>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize="none"
        autoCorrect={false}
        placeholderTextColor={p.muted}
        style={{
          color: p.ink,
          borderWidth: 1,
          borderColor: p.line,
          borderRadius: 14,
          padding: 16,
          fontSize: 16,
        }}
        {...props}
      />
    </View>
  );
}
