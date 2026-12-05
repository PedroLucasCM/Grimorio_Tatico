import React from 'react';
import { useCharacters } from '../../context/CharacterContext.jsx';
import { useProfiles } from '../../context/ProfileContext.jsx';
import {
  calculateTormenta20SkillValue,
  calculateTormenta20Stats,
  getTormenta20TrainedSkillIds,
  getTormenta20BaseAttributes,
  TORMENTA20_ATTRIBUTE_FIELDS,
  TORMENTA20_CUSTOM_OPTION_CATEGORIES,
  TORMENTA20_SKILLS,
} from '../../systems/tormenta20/player-sheet.js';

const TONES = {
  neutral: 'border-zinc-800 bg-zinc-950/70 text-zinc-100',
  amber: 'border-amber-900/50 bg-gradient-to-br from-amber-950/30 to-zinc-950 text-amber-200',
  emerald: 'border-emerald-900/50 bg-gradient-to-br from-emerald-950/30 to-zinc-950 text-emerald-200',
  purple: 'border-purple-900/50 bg-gradient-to-br from-purple-950/30 to-zinc-950 text-purple-200',
  sky: 'border-sky-900/50 bg-gradient-to-br from-sky-950/30 to-zinc-950 text-sky-200',
};

function InfoCard({ label, value, tone = 'neutral', prominent = false }) {
  const displayValue = value === null || value === undefined || value === '' ? '—' : value;
  return (
    <div className={`rounded-xl border px-3 py-2.5 ${TONES[tone] || TONES.neutral}`}>
      <span className="block text-[9px] font-black uppercase tracking-[0.16em] text-zinc-500">{label}</span>
      <span className={`mt-1 block truncate font-black ${prominent ? 'text-2xl' : 'text-sm'}`}>{displayValue}</span>
    </div>
  );
}

function TextSection({ title, value }) {
  const lines = String(value || '').split('\n').map((line) => line.trim()).filter(Boolean);
  const icon = {
    Perícias: 'fa-scroll',
    'Poderes e habilidades': 'fa-burst',
    Magias: 'fa-wand-sparkles',
    'Equipamento e armas': 'fa-sack-xmark',
    'Benefícios da origem': 'fa-compass',
    'Habilidades raciais': 'fa-dna',
    'Habilidades de classe': 'fa-khanda',
    'Devoção': 'fa-sun',
    Proficiências: 'fa-shield',
    Anotações: 'fa-feather-pointed',
  }[title] || 'fa-book-open';
  return (
    <section className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900/70 to-zinc-950/70 p-4">
      <h3 className="mb-3 flex items-center gap-2 text-xs font-black uppercase tracking-wide text-zinc-200">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-900/40 bg-amber-950/30 text-amber-400">
          <i className={`fa-solid ${icon}`}></i>
        </span>
        {title}
        {lines.length > 0 && <span className="ml-auto rounded-full border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-[9px] text-zinc-500">{lines.length}</span>}
      </h3>
      {lines.length ? (
        <ul className="space-y-2 text-sm text-zinc-300">
          {lines.map((line, index) => (
            <li key={`${title}-${index}`} className="flex gap-2 leading-relaxed">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-600"></span>
              <span>{line}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-lg border border-dashed border-zinc-800 px-3 py-4 text-center text-xs italic text-zinc-600">Nada registrado ainda.</p>
      )}
    </section>
  );
}

export default function TormentaCharacterViewModal({ readOnly = false }) {
  const { viewingCharacter, closeViewModal, updateCharacterStats, exportCharacter } = useCharacters();
  const { profiles } = useProfiles();

  if (!viewingCharacter) return null;

  const character = viewingCharacter;
  const calculated = calculateTormenta20Stats({
    ...character,
    baseAttributes: getTormenta20BaseAttributes(character),
  });
  const savedSkillNames = Array.isArray(character.tormentaSkills) ? character.tormentaSkills : [];
  const legacySkillIds = savedSkillNames
    .map((name) => TORMENTA20_SKILLS.find((skill) => skill.name.toLocaleLowerCase() === String(name).trim().toLocaleLowerCase())?.id)
    .filter(Boolean);
  const trainedSkillIds = new Set([
    ...getTormenta20TrainedSkillIds(character.characterClass, character.tormentaSkillTraining),
    ...legacySkillIds,
  ]);
  const trainedSkillLines = TORMENTA20_SKILLS
    .filter(({ id }) => trainedSkillIds.has(id))
    .map((skill) => {
      const attribute = TORMENTA20_ATTRIBUTE_FIELDS.find(({ key }) => key === skill.attribute);
      const value = calculateTormenta20SkillValue({
        level: character.level,
        attributeModifier: calculated.attributes[skill.attribute],
        trained: true,
      });
      return `${skill.name} (${attribute.label.slice(0, 3)}) ${value >= 0 ? `+${value}` : value}`;
    });
  const skillNotes = Array.isArray(character.tormentaSkillNotes)
    ? character.tormentaSkillNotes
    : savedSkillNames.filter((name) => !legacySkillIds.some((skillId) => (
      TORMENTA20_SKILLS.find(({ id }) => id === skillId)?.name.toLocaleLowerCase()
      === String(name).trim().toLocaleLowerCase()
    )));
  const displayedSkills = [...trainedSkillLines, ...skillNotes].join('\n');
  const customEntryLines = (Array.isArray(character.tormentaCustomEntries) ? character.tormentaCustomEntries : [])
    .filter((entry) => typeof entry?.name === 'string' && entry.name.trim())
    .map((entry) => {
      const category = TORMENTA20_CUSTOM_OPTION_CATEGORIES.find(({ id }) => id === entry.category)?.label || 'Outro';
      const notes = typeof entry.notes === 'string' ? entry.notes.trim() : '';
      return `${category}: ${entry.name}${notes ? ` — ${notes}` : ''}`;
    })
    .join('\n');
  const raceName = character.race === 'Suraggel' && character.raceVariant
    ? `${character.race} (${character.raceVariant === 'aggelus' ? 'Aggelus' : 'Sulfure'})`
    : character.race;
  const ownerName = profiles.find((profile) => profile.id === character.ownerProfileId)?.name
    || (character.ownerProfileId ? 'Perfil removido' : 'Sem dono');
  const updateResource = (field, delta) => {
    const maximum = field === 'hpCurrent' ? character.hpMax : character.resourceMax;
    const next = Math.min(maximum || 0, Math.max(0, (Number(character[field]) || 0) + delta));
    updateCharacterStats(character.id, { [field]: next });
  };
  const renderResource = (label, currentField, maxField, tone, icon) => {
    const current = Math.max(0, Number(character[currentField]) || 0);
    const maximum = Math.max(0, Number(character[maxField]) || 0);
    const progress = maximum > 0 ? Math.min(100, (current / maximum) * 100) : 0;
    const barTone = tone === 'emerald' ? 'bg-emerald-500' : 'bg-purple-500';
    const textTone = tone === 'emerald' ? 'text-emerald-300' : 'text-purple-300';
    return (
      <div key={label} className={`rounded-2xl border p-4 ${tone === 'emerald' ? 'border-emerald-900/50 bg-gradient-to-br from-emerald-950/30 to-zinc-950' : 'border-purple-900/50 bg-gradient-to-br from-purple-950/30 to-zinc-950'}`}>
        <div className="flex items-center justify-between">
          <span className={`flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.18em] ${textTone}`}>
            <i className={`fa-solid ${icon}`}></i>{label}
          </span>
          <span className="text-[10px] font-bold text-zinc-600">RECURSO</span>
        </div>
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="text-2xl font-black tracking-tight text-zinc-100">{current}<span className="mx-1 text-zinc-600">/</span><span className="text-base text-zinc-400">{maximum}</span></span>
          {!readOnly && (
            <div className="flex gap-1.5">
              <button type="button" onClick={() => updateResource(currentField, -1)} aria-label={`Diminuir ${label}`} className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-950/70 text-zinc-300 transition hover:border-zinc-500 hover:bg-zinc-800">−</button>
              <button type="button" onClick={() => updateResource(currentField, 1)} aria-label={`Aumentar ${label}`} className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-950/70 text-zinc-300 transition hover:border-zinc-500 hover:bg-zinc-800">+</button>
            </div>
          )}
        </div>
        <div
          role="progressbar"
          aria-label={`${label} atuais`}
          aria-valuemin={0}
          aria-valuemax={maximum || 1}
          aria-valuenow={current}
          className="mt-3 h-1.5 overflow-hidden rounded-full bg-zinc-900"
        >
          <div className={`h-full rounded-full transition-all ${barTone}`} style={{ width: `${progress}%` }}></div>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-zinc-950/95 p-3 sm:p-5" onClick={closeViewModal}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="tormenta-view-title"
        className="my-auto flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-amber-900/40 bg-zinc-900 shadow-[0_24px_100px_-24px_rgba(0,0,0,0.9)]"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="relative flex items-start justify-between gap-4 overflow-hidden border-b border-zinc-800 bg-gradient-to-r from-zinc-950 via-red-950/25 to-zinc-950 px-5 py-5 sm:px-7">
          <div className="pointer-events-none absolute -right-8 -top-14 h-40 w-40 rounded-full bg-red-700/10 blur-3xl"></div>
          <div className="flex items-center gap-3">
            {character.avatar ? (
              <img src={character.avatar} alt="" className="h-16 w-16 rounded-xl border border-amber-900/50 object-cover shadow-lg shadow-black/30" />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-amber-900/50 bg-zinc-900 text-2xl font-black text-amber-300 shadow-lg shadow-black/30">
                {character.name?.charAt(0)?.toUpperCase() || <i className="fa-solid fa-dragon"></i>}
              </div>
            )}
            <div className="relative min-w-0">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-800/50 bg-blue-950/40 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-blue-300">
                <i className="fa-solid fa-user"></i>Jogador <span className="text-zinc-600">/</span> Tormenta20
              </span>
              <h2 id="tormenta-view-title" className="mt-1 truncate text-xl font-black text-zinc-100 sm:text-2xl">{character.name}</h2>
              <p className="mt-1 truncate text-xs text-zinc-400">{[raceName, character.characterClass, character.origin].filter(Boolean).join(' · ') || 'Aventureiro'}</p>
              <p className="truncate text-[10px] text-zinc-600">Dono: {ownerName}</p>
            </div>
          </div>
          <div className="relative flex shrink-0 gap-2">
            <button type="button" onClick={() => exportCharacter(character)} className="rounded-lg border border-zinc-700 bg-zinc-950/60 px-3 py-2 text-xs font-semibold text-zinc-300 transition hover:border-amber-800/70 hover:text-amber-200">
              <i className="fa-solid fa-download sm:mr-1.5"></i><span className="hidden sm:inline">Exportar</span>
            </button>
            <button type="button" onClick={closeViewModal} aria-label="Fechar ficha" className="rounded-lg border border-zinc-800 p-2 text-zinc-400 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-white">
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>
        </header>

        <div className="space-y-5 overflow-y-auto bg-[radial-gradient(ellipse_at_top,rgba(127,29,29,0.08),transparent_55%)] p-4 sm:p-7">
          <section className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            <InfoCard label="Raça" value={raceName} />
            <InfoCard label="Classe" value={character.characterClass} />
            <InfoCard label="Origem" value={character.origin} />
            <InfoCard label="Divindade" value={character.deity} />
            <InfoCard label="Nível" value={character.level} tone="amber" />
            <InfoCard label="Iniciativa" value={character.initBonus} tone="sky" />
            <InfoCard label="XP" value={character.tormentaExperiencePoints} />
            <InfoCard label="Dinheiro (T$)" value={character.tormentaStartingMoney} />
          </section>

          <section className="grid gap-3 sm:grid-cols-2">
            {renderResource('Pontos de Vida', 'hpCurrent', 'hpMax', 'emerald', 'fa-heart')}
            {renderResource('Pontos de Mana', 'resourceCurrent', 'resourceMax', 'purple', 'fa-wand-sparkles')}
          </section>
          <section className="grid grid-cols-2 gap-2">
            <InfoCard label="Defesa" value={character.defense} tone="sky" prominent />
            <InfoCard label="Deslocamento" value={character.movement} tone="amber" />
          </section>

          <section className="rounded-2xl border border-zinc-800 bg-zinc-950/60 p-4 sm:p-5">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-black uppercase tracking-wide text-zinc-100">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-800/50 bg-amber-950/40 text-amber-300"><i className="fa-solid fa-chart-simple"></i></span>
              Atributos <span className="text-[10px] font-semibold normal-case tracking-normal text-zinc-500">(modificadores diretos)</span>
            </h3>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {TORMENTA20_ATTRIBUTE_FIELDS.map(({ key, label }, index) => (
                <div key={key} className={`rounded-xl border border-zinc-800 bg-gradient-to-b from-zinc-900 to-zinc-950 px-2 py-3 text-center ${index === 0 ? 'hover:border-red-900/60' : 'hover:border-amber-900/60'} transition`}>
                  <span className="block text-[9px] font-black uppercase tracking-[0.16em] text-zinc-500">{label}</span>
                  <span className="mt-1 block text-2xl font-black text-amber-300">{calculated.attributes[key]}</span>
                  <span className="mt-1 block text-[9px] text-zinc-600">
                    Base {calculated.baseAttributes[key]} · Raça {calculated.raceModifiers[key] >= 0 ? '+' : ''}{calculated.raceModifiers[key] || 0}
                    {calculated.attributeIncreaseModifiers[key] > 0 && ` · Nível +${calculated.attributeIncreaseModifiers[key]}`}
                  </span>
                </div>
              ))}
            </div>
            {calculated.attributeMinimumEffects.length > 0 && (
              <div role="alert" className="mt-3 rounded-lg border border-red-800/70 bg-red-950/30 p-3 text-xs text-red-200">
                <p className="font-bold">Efeito por atributo abaixo de −5</p>
                <ul className="mt-1 space-y-1">
                  {calculated.attributeMinimumEffects.map(({ key, label, value, effect }) => (
                    <li key={key}>{label} {value}: {effect} (ignora imunidades).</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className="grid gap-3 sm:grid-cols-2">
            <TextSection title="Benefícios da origem" value={character.tormentaOriginBenefits} />
            <TextSection title="Habilidades raciais" value={character.tormentaRaceAbilities} />
            <TextSection title="Habilidades de classe" value={character.tormentaClassFeatures} />
            <TextSection title="Devoção" value={character.tormentaDeityPower} />
            <TextSection title="Proficiências" value={character.tormentaProficiencies} />
            <TextSection title="Registros personalizados" value={customEntryLines} />
            <TextSection title="Perícias" value={displayedSkills} />
            <TextSection title="Poderes e habilidades" value={character.tormentaPowers} />
            <TextSection title="Magias" value={character.tormentaSpells} />
            <TextSection title="Equipamento e armas" value={character.tormentaEquipment} />
          </section>

          <TextSection title="Anotações" value={character.notes} />
          <p className="border-t border-zinc-800 pt-3 text-center text-[9px] font-bold uppercase tracking-[0.2em] text-zinc-700">Grimório Tático · ficha de jogador</p>
        </div>
      </section>
    </div>
  );
}
