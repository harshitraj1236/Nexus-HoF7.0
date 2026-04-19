import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";

import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { ProblemSection } from './components/ProblemSection';
import { SolutionSection } from './components/SolutionSection';
import { BenefitsSection } from './components/BenefitsSection';
import { WorkflowSection } from './components/WorkflowSection';
import { ModularSection } from './components/ModularSection';
import { Footer } from './components/Footer';
import PostJobPage from './components/PostJobPage';
import FindJob from './components/FindJob';
import FreelancerDashboard from './components/FreelancerDashboard';
import JobDetailsPage from './components/JobDetailsPage';
import RoleSelectPage from './components/RoleSelectPage';
import FreelancerSignUp from './components/FreelancerSignUp';
import ClientSignup from './components/ClientSignup'; 
import SignIn from './components/SignIn';
import {
  clearStoredAuth,
  fetchProfile,
  getStoredAuth,
} from './lib/api';

function LandingPage({ isLoggedIn, setIsLoggedIn, user }) {
  return (
    <div className="min-h-screen bg-[#0B0F19] text-gray-200">
      
      {/* Pass auth state */}
      <Navbar isLoggedIn={isLoggedIn} setIsLoggedIn={setIsLoggedIn} user={user} />

      <main>
        <HeroSection isLoggedIn={isLoggedIn} user={user} />
        <ProblemSection />
        <SolutionSection />
        <BenefitsSection />
        <WorkflowSection />
        <ModularSection />
      </main>

      <Footer />
    </div>
  );
}


export default function App() {
  const [authSession, setAuthSession] = useState(() => getStoredAuth())
  const [isAuthLoading, setIsAuthLoading] = useState(() =>
    Boolean(getStoredAuth()?.accessToken),
  )
  const isLoggedIn = Boolean(authSession?.accessToken)
  const authGate = isAuthLoading ? (
    <div className="h-screen flex items-center justify-center text-white text-xl bg-[#0B0F19]">
      Loading your session...
    </div>
  ) : (
    <div className="h-screen flex items-center justify-center text-white text-xl bg-[#0B0F19]">
      Please sign in to access this page
    </div>
  )

  useEffect(() => {
    let isMounted = true

    async function hydrateSession() {
      if (!authSession?.accessToken || !authSession?.user?.walletAddress) {
        if (isMounted) {
          setIsAuthLoading(false)
        }
        return
      }

      try {
        const response = await fetchProfile(authSession.user.walletAddress)

        if (isMounted) {
          setAuthSession((currentSession) => ({
            ...currentSession,
            user: response.profile,
          }))
        }
      } catch {
        clearStoredAuth()

        if (isMounted) {
          setAuthSession(null)
        }
      } finally {
        if (isMounted) {
          setIsAuthLoading(false)
        }
      }
    }

    hydrateSession()

    return () => {
      isMounted = false
    }
  }, [])

  return (
    <Router>
      <Routes>

        {/* Home */}
        <Route
          path="/"
          element={
            <LandingPage
              isLoggedIn={isLoggedIn}
              setIsLoggedIn={(nextValue) =>
                setAuthSession((currentSession) =>
                  nextValue ? currentSession : null,
                )
              }
              user={authSession?.user ?? null}
            />
          }
        />

        {/* Post Job Page */}
        <Route
          path="/post-job"
          element={
            isLoggedIn ? (
              <PostJobPage />
            ) : (
              authGate
            )
          }
        />
        <Route
          path="/find-work"
          element={<FindJob isLoggedIn={isLoggedIn} />}
        />
        <Route
          path="/dashboard"
          element={
            isLoggedIn ? (
              <FreelancerDashboard user={authSession?.user ?? null} />
            ) : (
              authGate
            )
          }
        />
        <Route path="/job/:jobReference" element={<JobDetailsPage />} />
        <Route path="/choose-role" element={<RoleSelectPage />} />
        <Route
          path="/signin"
          element={<SignIn setAuthSession={setAuthSession} />}
        />
        <Route
          path="/signup-freelancer"
          element={<FreelancerSignUp setAuthSession={setAuthSession} />}
        />
        <Route
          path="/client-signup"
          element={<ClientSignup setAuthSession={setAuthSession} />}
        />
      </Routes>
    </Router>
  );
}
