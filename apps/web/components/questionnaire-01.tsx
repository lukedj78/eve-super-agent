'use client'

import { useState } from 'react'
import { Button } from '@eve-super-agent/ui/components/button'
import {
  Questionnaire,
  QuestionnaireActions,
  QuestionnaireChoice,
  QuestionnaireChoiceDescription,
  QuestionnaireChoices,
  QuestionnaireDescription,
  QuestionnaireError,
  QuestionnaireInput,
  QuestionnaireItem,
  QuestionnaireNext,
  QuestionnairePrevious,
  QuestionnaireProgress,
  QuestionnaireSkip,
  QuestionnaireSubmit,
  QuestionnaireTitle,
} from '@eve-super-agent/ui/components/questionnaire'

type Shortcuts = 'letters' | 'numbers' | 'none'

// The same questions as data, so the questionnaire knows the order and what can't be skipped.
export default function Questionnaire01({ shortcuts = 'letters' }: { shortcuts?: Shortcuts }) {
  const [sent, setSent] = useState<string | null>(null)
  if (sent) {
    return (
      <p role="status">
        Thanks: {sent}.{' '}
        <Button variant="link" onClick={() => setSent(null)}>
          Answer the reader survey again
        </Button>
      </p>
    )
  }
  return (
    <Questionnaire
      aria-label="Reader survey"
      shortcuts={shortcuts === 'none' ? undefined : shortcuts}
      className="w-full max-w-[480px]"
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        setSent([data.get('frequency'), ...data.getAll('sections'), data.get('wish')].filter(Boolean).join(', '))
      }}
    >
      <QuestionnaireProgress />
      <QuestionnaireItem name="frequency" required>
        <QuestionnaireTitle>How often should the newsletter arrive?</QuestionnaireTitle>
        <QuestionnaireChoices>
          <QuestionnaireChoice value="weekly">Weekly</QuestionnaireChoice>
          <QuestionnaireChoice value="fortnightly">
            Every two weeks
            <QuestionnaireChoiceDescription>The one most readers pick</QuestionnaireChoiceDescription>
          </QuestionnaireChoice>
          <QuestionnaireChoice value="monthly">Monthly</QuestionnaireChoice>
        </QuestionnaireChoices>
        <QuestionnaireError />
      </QuestionnaireItem>
      <QuestionnaireItem name="sections" multiple>
        <QuestionnaireTitle>Which sections do you read first?</QuestionnaireTitle>
        <QuestionnaireDescription>Pick as many as you like.</QuestionnaireDescription>
        <QuestionnaireChoices>
          <QuestionnaireChoice value="essays">Essays</QuestionnaireChoice>
          <QuestionnaireChoice value="letters">Letters</QuestionnaireChoice>
          <QuestionnaireChoice value="photo">Photo stories</QuestionnaireChoice>
        </QuestionnaireChoices>
        <QuestionnaireError />
      </QuestionnaireItem>
      <QuestionnaireItem name="wish">
        <QuestionnaireTitle>Anything you’d like more of?</QuestionnaireTitle>
        <QuestionnaireInput aria-label="Anything you’d like more of?" placeholder="Maps, recipes, longer letters…" />
        <QuestionnaireError />
      </QuestionnaireItem>
      <QuestionnaireActions>
        <QuestionnairePrevious />
        <QuestionnaireSkip />
        <QuestionnaireNext />
        <QuestionnaireSubmit />
      </QuestionnaireActions>
    </Questionnaire>
  )
}
