'use client'

import {
  Questionnaire,
  QuestionnaireActions,
  QuestionnaireChoice,
  QuestionnaireChoices,
  QuestionnaireError,
  QuestionnaireInput,
  QuestionnaireItem,
  QuestionnaireNext,
  QuestionnairePrevious,
  QuestionnaireProgress,
  QuestionnaireSubmit,
  QuestionnaireTitle,
} from '@eve-super-agent/ui/components/questionnaire'
import type { Answer, Question } from './responder'

/** The assistant's questions, pinned above the field until they're answered. */
function QuestionCard({ questions, onAnswer }: { questions: Question[]; onAnswer: (answers: Answer[]) => void }) {
  return (
    <div className="sticky bottom-2 z-1 box-border w-full max-w-[42rem] mx-auto pt-2 px-6 pb-0 max-md:px-4">
      <div className="p-4 border border-halo rounded-surface bg-popover shadow-popup">
        <Questionnaire
          aria-label="Questions from the assistant"
          onSubmit={(event) => {
            event.preventDefault()
            const data = new FormData(event.currentTarget)
            onAnswer(
              questions.map((question, index) => ({
                question: question.question,
                answer: String(data.get(`q${index}`) ?? ''),
              })),
            )
          }}
        >
          {questions.length > 1 && <QuestionnaireProgress />}
          {questions.map((question, index) => (
            <QuestionnaireItem key={question.question} name={`q${index}`} required>
              <QuestionnaireTitle>{question.question}</QuestionnaireTitle>
              <QuestionnaireChoices>
                {question.choices.map((choice) => (
                  <QuestionnaireChoice key={choice} value={choice}>
                    {choice}
                  </QuestionnaireChoice>
                ))}
                <QuestionnaireInput aria-label="Another answer" placeholder="Type another answer…" />
              </QuestionnaireChoices>
              <QuestionnaireError />
            </QuestionnaireItem>
          ))}
          <QuestionnaireActions>
            <QuestionnairePrevious />
            <QuestionnaireNext />
            <QuestionnaireSubmit>Answer</QuestionnaireSubmit>
          </QuestionnaireActions>
        </Questionnaire>
      </div>
    </div>
  )
}

export { QuestionCard }
