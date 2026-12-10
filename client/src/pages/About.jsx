import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  FaCalendarCheck,
  FaChartLine,
  FaChalkboardTeacher,
  FaGraduationCap,
  FaListAlt,
  FaRegComments,
  FaTasks,
  FaUserGraduate,
} from 'react-icons/fa'

const workflow = [
  {
    icon: FaChalkboardTeacher,
    title: 'Select an interviewer',
    description: 'Choose from interviewers who are available for mock interview sessions.',
  },
  {
    icon: FaTasks,
    title: 'Choose an interview type',
    description: 'Prepare across Frontend, Backend, Full Stack, or Behavioural interviews.',
  },
  {
    icon: FaCalendarCheck,
    title: 'Schedule your interview',
    description: 'Select a date and time to book a structured mock interview.',
  },
  {
    icon: FaListAlt,
    title: 'Track your interviews',
    description: 'Keep upcoming sessions and completed interview history in one place.',
  },
  {
    icon: FaRegComments,
    title: 'Use practice questions',
    description: 'Review category-based questions before or after scheduling practice.',
  },
]

const carouselSlides = [
  {
    title: 'Choose an interviewer',
    description: 'Browse active interviewers and compare their expertise and experience before selecting the right interviewer.',
  },
  {
    title: 'Schedule a mock interview',
    description: 'Select an interview type, choose a date and time at least one hour in advance, and schedule your mock interview.',
  },
  {
    title: 'Track upcoming and past interviews',
    description: 'View scheduled interviews and completed interview sessions with feedback, score, and results.',
  },
  {
    title: 'Practise with interview questions',
    description: 'Filter practice questions by Frontend, Backend, Full Stack, or Behavioural categories and prepare by difficulty.',
  },
]

const faqItems = [
  {
    question: 'How do I schedule a mock interview?',
    answer: 'Open the Dashboard, select an active interviewer and interview type, choose a valid date and time at least one hour ahead, and submit the schedule form.',
  },
  {
    question: 'Which interview types are available?',
    answer: 'You can choose from Frontend, Backend, Full Stack, and Behavioural mock interviews.',
  },
  {
    question: 'Where can I view my interviews?',
    answer: 'Open My Interviews to view Upcoming and Completed Interview records, filter them by interview type, and change pages when needed.',
  },
  {
    question: 'How do practice questions work?',
    answer: 'Open Practice Resource and select a category to view active questions, difficulty levels, and tags for that category.',
  },
  {
    question: 'Can I update my profile?',
    answer: 'Yes. Open My Profile to update your name, contact number, and date of birth, or clear an optional contact or date of birth value.',
  },
]

const benefits = [
  {
    icon: FaGraduationCap,
    title: 'Structured practice',
    description: 'Build confidence through organized mock interview sessions.',
  },
  {
    icon: FaUserGraduate,
    title: 'Preparation for real roles',
    description: 'Practice for several technical and behavioural interview formats.',
  },
  {
    icon: FaChartLine,
    title: 'Skill improvement',
    description: 'Develop technical knowledge and communication through regular practice.',
  },
]

const exploreLinks = [
  {
    to: '/dashboard',
    title: 'Dashboard',
    description: 'Find interviewers and schedule a mock interview.',
  },
  {
    to: '/my-interviews',
    title: 'My Interviews',
    description: 'View upcoming sessions and past interview history.',
  },
  {
    to: '/practice-resource',
    title: 'Practice Resource',
    description: 'Explore questions organized by interview category.',
  },
]

export default function About() {
  const [activeSlide, setActiveSlide] = useState(0)
  const [openFaq, setOpenFaq] = useState(null)

  function showPreviousSlide() {
    setActiveSlide((current) => (current - 1 + carouselSlides.length) % carouselSlides.length)
  }

  function showNextSlide() {
    setActiveSlide((current) => (current + 1) % carouselSlides.length)
  }

  function handleCarouselKeyDown(event) {
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      showPreviousSlide()
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      showNextSlide()
    }
  }

  function toggleFaq(index) {
    setOpenFaq((current) => (current === index ? null : index))
  }

  const slide = carouselSlides[activeSlide]

  return (
    <section className="space-y-8">
      <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-sm font-bold uppercase tracking-wide text-blue-600">
          About MeetConnect
        </p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900 sm:text-4xl">
          Prepare for interviews with confidence
        </h1>
        <p className="mt-4 max-w-3xl leading-7 text-slate-600">
          MeetConnect is a mock interview scheduling platform that helps students
          prepare for job interviews. It brings interview scheduling, interview
          history, and focused practice resources into one student-friendly place.
        </p>
      </header>

      <section>
        <h2 className="text-xl font-bold text-slate-900">How MeetConnect Works</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {workflow.map(({ icon: Icon, title, description }) => (
            <article
              key={title}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Icon aria-hidden="true" className="text-lg" />
              </span>
              <h3 className="mt-4 font-bold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
            </article>
          ))}
        </div>

        <section
          role="region"
          aria-label="MeetConnect workflow carousel"
          aria-roledescription="carousel"
          tabIndex="0"
          onKeyDown={handleCarouselKeyDown}
          className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm outline-none focus:ring-2 focus:ring-blue-300 sm:p-7"
        >
          <div
            role="group"
            aria-roledescription="slide"
            aria-label={`${activeSlide + 1} of ${carouselSlides.length}: ${slide.title}`}
            className="min-h-36 rounded-xl border border-blue-100 bg-blue-50 p-5 sm:p-7"
          >
            <p className="text-xs font-bold uppercase tracking-wide text-blue-700">
              Workflow {activeSlide + 1} of {carouselSlides.length}
            </p>
            <h3 className="mt-2 text-2xl font-bold text-slate-900">{slide.title}</h3>
            <p className="mt-3 max-w-3xl leading-7 text-slate-600">{slide.description}</p>
          </div>

          <div className="mt-5 flex flex-col items-center justify-between gap-4 sm:flex-row">
            <div
              role="group"
              aria-label="Choose carousel slide"
              className="flex items-center gap-2"
            >
              {carouselSlides.map((carouselSlide, index) => (
                <button
                  key={carouselSlide.title}
                  type="button"
                  onClick={() => setActiveSlide(index)}
                  aria-label={`Show slide ${index + 1}: ${carouselSlide.title}`}
                  aria-current={activeSlide === index ? 'true' : undefined}
                  className={`h-3 w-3 rounded-full transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2 ${
                    activeSlide === index ? 'bg-blue-600' : 'bg-slate-300 hover:bg-slate-400'
                  }`}
                />
              ))}
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={showPreviousSlide}
                aria-label="Previous slide"
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={showNextSlide}
                aria-label="Next slide"
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2"
              >
                Next
              </button>
            </div>
          </div>
        </section>
      </section>

      <section>
        <h2 className="text-xl font-bold text-slate-900">Benefits for Students</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {benefits.map(({ icon: Icon, title, description }) => (
            <article
              key={title}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <Icon aria-hidden="true" className="text-2xl text-blue-600" />
              <h3 className="mt-3 font-bold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
            </article>
          ))}
        </div>
        <p className="mt-4 text-sm leading-6 text-slate-600">
          Students can also access interview practice resources and track interview
          history. When feedback or results are recorded for an interview, they can
          review that information through My Interviews.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-bold text-slate-900">Frequently Asked Questions</h2>
        <div className="mt-4 space-y-3">
          {faqItems.map((item, index) => {
            const isOpen = openFaq === index

            return (
              <article key={item.question} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <h3>
                  <button
                    id={`faq-button-${index}`}
                    type="button"
                    onClick={() => toggleFaq(index)}
                    aria-expanded={isOpen}
                    aria-controls={`faq-answer-${index}`}
                    className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left font-semibold text-slate-900 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-300 sm:px-5"
                  >
                    <span>{item.question}</span>
                    <span aria-hidden="true" className="text-xl text-blue-600">
                      {isOpen ? '−' : '+'}
                    </span>
                  </button>
                </h3>
                <div
                  id={`faq-answer-${index}`}
                  role="region"
                  aria-labelledby={`faq-button-${index}`}
                  hidden={!isOpen}
                  className="border-t border-slate-200 px-4 py-4 text-sm leading-6 text-slate-600 sm:px-5"
                >
                  {item.answer}
                </div>
              </article>
            )
          })}
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold text-slate-900">Explore MeetConnect</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {exploreLinks.map(({ to, title, description }) => (
            <Link
              key={to}
              to={to}
              className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-300"
            >
              <h3 className="font-bold text-slate-900 group-hover:text-blue-700">
                {title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
              <span className="mt-4 inline-block text-sm font-bold text-blue-600">
                Explore {title} →
              </span>
            </Link>
          ))}
        </div>
      </section>
    </section>
  )
}
