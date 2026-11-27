import React from 'react';
import { useCombat } from '../../context/CombatContext.jsx';
import CombatSetup from './CombatSetup.jsx';
import ActiveCombat from './ActiveCombat.jsx';
import TargetModal from './TargetModal.jsx';

export default function CombatView() {
  const { combat } = useCombat();

  return (
    <section className="space-y-6">
      {combat.active ? <ActiveCombat /> : <CombatSetup />}
      <TargetModal />
    </section>
  );
}
