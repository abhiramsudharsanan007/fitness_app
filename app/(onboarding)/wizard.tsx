import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { useStore } from '../store';
import { COLORS, RADIUS, SPACING } from '../../constants/theme';

export default function OnboardingWizard() {
  const profile = useStore((s) => s.profile);
  const setProfile = useStore((s) => s.setProfile);
  
  const [step, setStep] = useState(1);
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');
  const [age, setAge] = useState('');
  const [goalWeight, setGoalWeight] = useState('');
  const [goalDays, setGoalDays] = useState('90');
  
  const [error, setError] = useState('');

  const nextStep = () => {
    setError('');
    if (step === 2 && (!height || !age)) return setError("Please fill in your details.");
    if (step === 3 && (!weight || parseFloat(weight) <= 0)) return setError("Please enter a valid weight.");
    if (step === 4 && (!goalWeight || !goalDays)) return setError("Please set your goals.");
    
    if (step < 4) {
      setStep(s => s + 1);
    } else {
      // Final Submit
      setProfile({
        weight: parseFloat(weight) || 75,
        height: parseFloat(height) || 175,
        age: parseInt(age) || 25,
        goalWeight: parseFloat(goalWeight) || parseFloat(weight)-5,
        goalDeadlineDays: parseInt(goalDays) || 90
      });
    }
  };

  const renderDots = () => {
    return (
      <View style={s.dotWrap}>
        {[1,2,3,4].map(i => (
          <View key={i} style={[s.dot, step === i && s.dotActive, step > i && s.dotDone]} />
        ))}
      </View>
    );
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.container}>
      {renderDots()}
      <ScrollView contentContainerStyle={s.scroll}>
        
        {step === 1 && (
          <View style={s.slide}>
            <Text style={s.title}>Welcome,{'\n'}<Text style={{color: COLORS.amber}}>{profile?.name}</Text></Text>
            <Text style={s.sub}>{`Let's calibrate your premium fitness engine. We need your exact metrics to perfectly construct your dashboard.`}</Text>
          </View>
        )}

        {step === 2 && (
          <View style={s.slide}>
            <Text style={s.title}>Basic Stats</Text>
            <Text style={s.sub}>What is your height and age?</Text>
            
            <View style={s.inputRow}>
              <View style={s.inputCell}>
                <Text style={s.label}>HEIGHT (CM)</Text>
                <TextInput style={s.input} keyboardType="numeric" placeholder="180" placeholderTextColor={COLORS.textMuted} value={height} onChangeText={setHeight} autoFocus/>
              </View>
              <View style={s.inputCell}>
                <Text style={s.label}>AGE</Text>
                <TextInput style={s.input} keyboardType="numeric" placeholder="25" placeholderTextColor={COLORS.textMuted} value={age} onChangeText={setAge} />
              </View>
            </View>
          </View>
        )}

        {step === 3 && (
          <View style={s.slide}>
            <Text style={s.title}>Current Weight</Text>
            <Text style={s.sub}>Where are we starting today?</Text>
            
            <View style={s.inputWrap}>
              <Text style={s.label}>WEIGHT (KG)</Text>
              <TextInput style={[s.input, s.inputHero]} keyboardType="numeric" placeholder="75.0" placeholderTextColor={COLORS.textMuted} value={weight} onChangeText={setWeight} autoFocus/>
            </View>
          </View>
        )}

        {step === 4 && (
          <View style={s.slide}>
            <Text style={s.title}>Your Goal</Text>
            <Text style={s.sub}>What weight are you targeting?</Text>
            
            <View style={s.inputWrap}>
              <Text style={s.label}>GOAL WEIGHT (KG)</Text>
              <TextInput style={s.input} keyboardType="numeric" placeholder="70.0" placeholderTextColor={COLORS.textMuted} value={goalWeight} onChangeText={setGoalWeight} autoFocus/>
            </View>

            <View style={s.inputWrap}>
              <Text style={s.label}>TIMELINE (DAYS)</Text>
              <TextInput style={s.input} keyboardType="numeric" placeholder="90" placeholderTextColor={COLORS.textMuted} value={goalDays} onChangeText={setGoalDays} />
            </View>
          </View>
        )}

        {error ? <Text style={s.error}>{error}</Text> : null}
        
      </ScrollView>

      <View style={s.footer}>
        {step > 1 && (
          <TouchableOpacity style={s.backBtn} onPress={() => setStep(s => s - 1)}>
             <Text style={s.backTxt}>Back</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={s.nextBtn} onPress={nextStep}>
           <Text style={s.nextTxt}>{step === 4 ? "FINISH & START" : "CONTINUE"}</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  dotWrap: { flexDirection: 'row', justifyContent: 'center', marginTop: 60, marginBottom: 20, gap: 12 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.border },
  dotActive: { backgroundColor: COLORS.amber, width: 24 },
  dotDone: { backgroundColor: COLORS.amber + '50' },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: SPACING.xl },
  slide: { width: '100%', alignItems: 'flex-start' },
  title: { fontSize: 44, fontWeight: '900', color: COLORS.primary, letterSpacing: 1, lineHeight: 52 },
  sub: { fontSize: 16, color: COLORS.subtext, marginTop: 16, marginBottom: 40, lineHeight: 24 },
  inputWrap: { width: '100%', marginBottom: 20 },
  inputRow: { flexDirection: 'row', width: '100%', gap: 16, marginBottom: 20 },
  inputCell: { flex: 1 },
  label: { color: COLORS.subtext, fontSize: 11, fontWeight: '800', marginBottom: 8, letterSpacing: 1.5 },
  input: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 18, color: COLORS.text, fontSize: 20, fontWeight: '700' },
  inputHero: { fontSize: 32, paddingVertical: 24, paddingHorizontal: 24 },
  error: { color: COLORS.rose, textAlign: 'center', marginBottom: 20, fontWeight: '600' },
  footer: { flexDirection: 'row', padding: SPACING.xl, paddingBottom: 50, gap: 16 },
  backBtn: { paddingVertical: 18, paddingHorizontal: 24, borderRadius: RADIUS.lg, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, justifyContent:'center' },
  backTxt: { color: COLORS.subtext, fontSize: 16, fontWeight: '700' },
  nextBtn: { flex: 1, paddingVertical: 18, borderRadius: RADIUS.lg, backgroundColor: COLORS.amber, alignItems: 'center', justifyContent:'center', shadowColor: COLORS.amber, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5 },
  nextTxt: { color: COLORS.bg, fontSize: 16, fontWeight: '900', letterSpacing: 1 },
});
