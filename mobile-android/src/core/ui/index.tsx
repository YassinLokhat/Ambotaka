import type { PropsWithChildren, ReactNode } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type ViewProps,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { IconArrowLeft, IconMoon, IconSun } from "@tabler/icons-react-native";
import { useRouter } from "expo-router";
import { radius, spacing, typography, useTheme } from "@/src/core/theme";

type TextVariant = "body" | "muted" | "label" | "title" | "heading";

export function AppText({
  variant = "body",
  style,
  ...props
}: TextProps & { variant?: TextVariant }) {
  const { colors } = useTheme();
  const variantStyle = {
    body: { color: colors.text, fontFamily: typography.body, fontSize: 14, lineHeight: 20 },
    muted: { color: colors.muted, fontFamily: typography.body, fontSize: 12, lineHeight: 17 },
    label: { color: colors.muted, fontFamily: typography.semibold, fontSize: 11, lineHeight: 16 },
    title: { color: colors.text, fontFamily: typography.display, fontSize: 19, lineHeight: 25 },
    heading: { color: colors.text, fontFamily: typography.display, fontSize: 26, lineHeight: 34 },
  }[variant];

  return <Text {...props} style={[variantStyle, style]} />;
}

export function AppScreen({
  children,
  scroll = false,
  style,
  contentStyle,
}: PropsWithChildren<{
  scroll?: boolean;
  style?: ViewProps["style"];
  contentStyle?: ViewProps["style"];
}>) {
  const { colors } = useTheme();
  return (
    <SafeAreaView edges={["top", "bottom"]} style={[styles.screen, { backgroundColor: colors.background }, style]}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[styles.scrollContent, contentStyle]}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        children
      )}
    </SafeAreaView>
  );
}

export function AppHeader({
  title,
  subtitle,
  back,
  right,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
  right?: ReactNode;
}) {
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.line }]}>
      {back ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retour"
          hitSlop={8}
          onPress={() => router.back()}
          style={[styles.iconButton, { backgroundColor: colors.surfaceAlt }]}
        >
          <IconArrowLeft size={20} color={colors.text} />
        </Pressable>
      ) : null}
      <View style={styles.headerCopy}>
        <AppText variant="title">{title}</AppText>
        {subtitle ? <AppText variant="muted">{subtitle}</AppText> : null}
      </View>
      {right}
    </View>
  );
}

export function AppButton({
  children,
  variant = "primary",
  style,
  disabled,
  ...props
}: PropsWithChildren<
  Omit<PressableProps, "children"> & {
    variant?: "primary" | "outline" | "danger" | "quiet";
    style?: StyleProp<ViewStyle>;
  }
>) {
  const { colors } = useTheme();
  const palette = {
    primary: { backgroundColor: colors.primary, borderColor: colors.primary, text: colors.onPrimary },
    outline: { backgroundColor: colors.surface, borderColor: colors.line, text: colors.primary },
    danger: { backgroundColor: colors.dangerSoft, borderColor: colors.dangerSoft, text: colors.danger },
    quiet: { backgroundColor: "transparent", borderColor: "transparent", text: colors.primary },
  }[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      android_ripple={{ color: colors.line }}
      {...props}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
        style,
      ]}
    >
      {typeof children === "string" ? <Text style={[styles.buttonText, { color: palette.text }]}>{children}</Text> : children}
    </Pressable>
  );
}

export function ButtonLabel({ children, tone = "primary" }: PropsWithChildren<{ tone?: "primary" | "danger" }>) {
  const { colors } = useTheme();
  return <AppText style={[styles.buttonText, { color: tone === "danger" ? colors.danger : colors.onPrimary }]}>{children}</AppText>;
}

export function AppCard({
  children,
  style,
}: PropsWithChildren<{ style?: ViewProps["style"] }>) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }, style]}>
      {children}
    </View>
  );
}

export function AppPill({
  children,
  tone = "blue",
}: PropsWithChildren<{ tone?: "blue" | "success" | "warning" | "danger" | "neutral" }>) {
  const { colors } = useTheme();
  const palette = {
    blue: { bg: colors.primarySoft, fg: colors.primary },
    success: { bg: colors.successSoft, fg: colors.success },
    warning: { bg: colors.warningSoft, fg: colors.warning },
    danger: { bg: colors.dangerSoft, fg: colors.danger },
    neutral: { bg: colors.surfaceAlt, fg: colors.muted },
  }[tone];
  return (
    <View style={[styles.pill, { backgroundColor: palette.bg }]}>
      <AppText style={{ color: palette.fg, fontFamily: typography.semibold, fontSize: 11 }}>
        {children}
      </AppText>
    </View>
  );
}

export function AppBanner({
  title,
  message,
  tone = "warning",
}: {
  title: string;
  message: string;
  tone?: "warning" | "success" | "danger" | "info";
}) {
  const { colors } = useTheme();
  const palette = {
    warning: { bg: colors.warningSoft, fg: colors.warning },
    success: { bg: colors.successSoft, fg: colors.success },
    danger: { bg: colors.dangerSoft, fg: colors.danger },
    info: { bg: colors.primarySoft, fg: colors.primary },
  }[tone];
  return (
    <View style={[styles.banner, { backgroundColor: palette.bg }]}>
      <View style={styles.bannerCopy}>
        <AppText style={{ color: colors.text, fontFamily: typography.semibold }}>{title}</AppText>
        <AppText variant="muted" style={{ color: colors.text }}>{message}</AppText>
      </View>
      <View style={[styles.bannerMark, { backgroundColor: palette.fg }]} />
    </View>
  );
}

export function EmptyState({
  title,
  message,
  action,
}: {
  title: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <View style={styles.empty}>
      <AppText variant="title" style={styles.center}>{title}</AppText>
      <AppText variant="muted" style={styles.center}>{message}</AppText>
      {action}
    </View>
  );
}

export function ThemeToggle() {
  const { isDark, toggleTheme, colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isDark ? "Activer le thème clair" : "Activer le thème sombre"}
      hitSlop={8}
      onPress={toggleTheme}
      style={[styles.iconButton, { backgroundColor: colors.surfaceAlt }]}
    >
      {isDark ? <IconSun size={20} color={colors.text} /> : <IconMoon size={20} color={colors.text} />}
    </Pressable>
  );
}

export const uiStyles = StyleSheet.create({
  row: { alignItems: "center", flexDirection: "row", gap: spacing.sm },
  column: { gap: spacing.md },
  flex: { flex: 1 },
  center: { textAlign: "center" },
  separator: { height: StyleSheet.hairlineWidth },
});

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollContent: { gap: spacing.md, padding: spacing.xl, paddingBottom: spacing.xxl },
  header: {
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  headerCopy: { flex: 1, gap: 2 },
  iconButton: {
    alignItems: "center",
    borderRadius: radius.md,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  button: {
    alignItems: "center",
    borderRadius: radius.md,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 48,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  buttonText: { fontFamily: typography.semibold, fontSize: 13, textAlign: "center" },
  pressed: { opacity: 0.78 },
  disabled: { opacity: 0.55 },
  card: { borderRadius: radius.lg, borderWidth: 1, gap: spacing.sm, padding: spacing.lg },
  pill: { alignSelf: "flex-start", borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 },
  banner: { alignItems: "center", borderRadius: radius.md, flexDirection: "row", gap: spacing.md, padding: spacing.md },
  bannerCopy: { flex: 1, gap: 3 },
  bannerMark: { borderRadius: radius.pill, height: 8, width: 8 },
  empty: { alignItems: "center", gap: spacing.md, padding: spacing.xl },
  center: { textAlign: "center" },
});
