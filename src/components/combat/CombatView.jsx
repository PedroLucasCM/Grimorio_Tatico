import React from 'react';
import { useCombat } from '../../context/CombatContext.jsx';
import CombatSetup from './CombatSetup.jsx';
import ActiveCombat from './ActiveCombat.jsx';
import TargetModal from './TargetModal.jsx';
import CharacterViewModal from '../characters/CharacterViewModal.jsx';

export default function CombatView() {
  const { combat } = useCombat();

  return (
    <section className="space-y-6">
      {combat.active ? <ActiveCombat /> : <CombatSetup />}
      <TargetModal />
      <CharacterViewModal readOnly />
    </section>
  );
}
