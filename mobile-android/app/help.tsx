import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { radii, typography, spacing, useThemeStyles, type ThemeTokens } from '../src/core/theme';

const FAQ = [
  ['Pourquoi le trafic peut-il être simulé ?', 'Les données TomTom de trafic en temps réel ne couvrent pas Antananarivo. Ambotaka identifie les estimations simulées et ne les présente pas comme des mesures observées.'],
  ['La localisation est-elle obligatoire ?', 'Non. La carte et la recherche restent utilisables sans GPS. Une position fiable est nécessaire pour démarrer une navigation depuis votre emplacement.'],
  ['Comment signaler un incident ?', 'Choisissez une catégorie, placez le repère sur la carte puis vérifiez les informations avant l’envoi. Sans réseau, le signalement peut être mis en attente sur l’appareil.'],
  ['Où gérer mes données ?', 'Dans Confidentialité, vous pouvez retirer votre consentement statistique et demander la suppression des contributions associées à cette installation.'],
];

export default function Help() {
  const s = useThemeStyles(createStyles);
  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <ScrollView contentContainerStyle={s.content}>
        <Pressable onPress={() => router.back()}><Text style={s.back}>‹ Profil</Text></Pressable>
        <Text style={s.title}>Aide et assistance</Text>
        <Text style={s.subtitle}>Réponses aux questions fréquentes sur Ambotaka.</Text>
        {FAQ.map(([question, answer]) => (
          <View key={question} style={s.card}>
            <Text style={s.question}>{question}</Text>
            <Text style={s.answer}>{answer}</Text>
          </View>
        ))}
        <Pressable style={s.action} onPress={() => router.push('/feedback')}><Text style={s.actionText}>Contacter l’équipe</Text></Pressable>
        <Pressable onPress={() => router.push('/privacy')}><Text style={s.link}>Consulter la confidentialité</Text></Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemeTokens) => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  content: { padding: spacing.comfortable, gap: spacing.regular },
  back: { color: theme.accent, fontWeight: '800', paddingVertical: spacing.tight },
  title: { color: theme.navy, fontSize: typography.sizes.heroTitle, fontWeight: '800' },
  subtitle: { color: theme.muted, fontSize: typography.sizes.helper },
  card: { padding: spacing.lg, gap: spacing.sm, borderRadius: radii.lgPlus, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.panel },
  question: { color: theme.navy, fontSize: typography.sizes.bodyStrong, fontWeight: '800' },
  answer: { color: theme.muted, fontSize: typography.sizes.helper, lineHeight: typography.lineHeights.helper },
  action: { minHeight: 48, justifyContent: 'center', alignItems: 'center', borderRadius: radii.md, backgroundColor: theme.accent },
  actionText: { color: theme.onAccent, fontWeight: '800' },
  link: { color: theme.accent, fontWeight: '700', textAlign: 'center', padding: spacing.sm },
});
