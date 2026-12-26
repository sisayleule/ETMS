// =====================================================================================================================
// PROTECTED ROUTE COMPONENT wrapper
// Guards restricted routes and redirects users to appropriate screens depending on login status and role privileges.
// Props: children (wrapped page elements), allowedRoles (array of allowed roles like ['student'] or ['departmentHead']).
// =====================================================================================================================
import { useState } from 'react' // Import useState for local form state used in the forced password change screen
import { Navigate } from 'react-router-dom' // Import Navigate component from react-router-dom to execute programmatic redirects
import { useAuth } from '../context/AuthContext' // Import useAuth custom context hook to inspect current session parameters
import { supabase } from '../lib/supabase' // Import the shared Supabase client to call auth.updateUser and profiles table update
import { Lock, Eye, EyeOff } from 'lucide-react' // Import icons used in the forced password change screen

function ProtectedRoute({ children, allowedRoles }) { // Define the ProtectedRoute component accepting children and allowedRoles as parameters
  const { user, profile, loading, isBanned, mustChangePassword, refreshProfile, signOut } = useAuth() // Extract auth state; added mustChangePassword, refreshProfile, signOut for the forced password change gate

  // --- Local state for the forced "Set a New Password" screen ---
  const [newPassword, setNewPassword] = useState('') // Holds the value of the New Password input field
  const [confirmPassword, setConfirmPassword] = useState('') // Holds the value of the Confirm New Password input field
  const [showNew, setShowNew] = useState(false) // Toggles plain-text visibility for the New Password input
  const [showConfirm, setShowConfirm] = useState(false) // Toggles plain-text visibility for the Confirm New Password input
  const [pwError, setPwError] = useState(null) // Holds an inline validation or server error message
  const [pwLoading, setPwLoading] = useState(false) // Tracks whether the save request is in flight to disable the button

  // handleSetNewPassword — validates inputs, calls Supabase Auth to change the password,
  // then clears the must_change_password flag in the profiles table and refreshes context.
  async function handleSetNewPassword() { // Define async handler for the Save Password button
    setPwError(null) // Clear any previous error before re-validating

    if (newPassword.length < 8) { // Enforce minimum 8-character password requirement
      setPwError('Password must be at least 8 characters.') // Show inline error
      return // Stop without calling the API
    } // End length check

    if (newPassword !== confirmPassword) { // Ensure the two fields match before submitting
      setPwError('Passwords do not match.') // Show inline mismatch error
      return // Stop without calling the API
    } // End match check

    setPwLoading(true) // Enter loading state to disable the button and show feedback

    const { error: authError } = await supabase.auth.updateUser({ password: newPassword }) // Call Supabase Auth to set the new password; this invalidates the old temp password immediately

    if (authError) { // Check if the auth update returned an error
      setPwError(authError.message || 'Failed to update password. Please try again.') // Show the error inline
      setPwLoading(false) // Re-enable the button for retry
      return // Stop without clearing the flag
    } // End auth error check

    // Password updated successfully in Auth — now clear the must_change_password flag
    await supabase // Call the Supabase client to update the profiles table
      .from('profiles') // Target the profiles table
      .update({ must_change_password: false }) // Set the flag to false so the gate no longer intercepts this user
      .eq('id', user.id) // Filter to only update the currently logged-in user's row

    await refreshProfile() // Re-fetch the profile from the database so mustChangePassword becomes false in context, which re-renders this component and passes through to children

    setPwLoading(false) // Reset loading state (component will unmount the gate on re-render, but reset defensively)
  } // End handleSetNewPassword function

  if (loading) { // Check if the authentication context is still initializing and retrieving user sessions
    return ( // Render an elegant loading overlay if the system is loading user records
      <div className="min-h-screen bg-bg-primary flex items-center justify-center"> {/* Centered container with primary theme background */}
        <p className="text-gold font-sans text-sm tracking-widest uppercase animate-pulse"> {/* Gold animated pulse indicator text */}
          Loading ETMS... {/* Standard system loading message */}
        </p> {/* Close indicator text */}
      </div> // Close container div
    ) // Close return statement
  } // Close loading status condition check

  if (!user) { // Check if the user is unauthenticated or has no active session inside Supabase Auth
    return <Navigate to="/login" replace /> // Redirect the unauthenticated user to the login screen, replacing route history
  } // Close unauthenticated user condition check

  if (!profile) { // Check if the core user session exists but the custom database profile record is still being fetched
    return ( // Render a loading overlay while the custom profile is being retrieved from profiles table
      <div className="min-h-screen bg-bg-primary flex items-center justify-center"> {/* Full screen layout container with dark theme */}
        <p className="text-gold font-sans text-sm tracking-widest uppercase animate-pulse"> {/* Animated pulse text in gold */}
          Loading profile... {/* Standard profile retrieval message */}
        </p> {/* Close loading text */}
      </div> // Close container div
    ) // Close return statement
  } // Close missing profile condition check

  if (allowedRoles && !allowedRoles.includes(profile.role)) { // Validate if current user's role is permitted to view this specific page
    return <Navigate to="/unauthorized" replace /> // Redirect unauthorized users to access-denied route, replacing history stack
  } // Close role authorization validation check

  // ENFORCE BAN - if the logged-in student's account is banned, show suspension screen instead of requested page for every protected route
  if (isBanned && allowedRoles?.includes('student')) { // Check if user is banned AND this route allows students (don't block dept heads)
    return ( // Render full-screen account suspension message instead of the protected page content
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6"> {/* Full screen centered container with light background */}
        <div className="text-center max-w-md bg-white p-8 rounded-lg shadow-lg"> {/* Card container for suspension message */}
          <div className="mb-4"> {/* Icon container */}
            <svg className="mx-auto h-16 w-16 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"> {/* Red warning icon */}
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /> {/* Warning triangle path */}
            </svg> {/* Close warning icon */}
          </div> {/* Close icon container */}
          <h1 className="text-2xl font-bold text-red-600 mb-3">Account Suspended</h1> {/* Main suspension heading */}
          <p className="text-gray-700 text-base mb-2"> {/* Suspension explanation message */}
            Your account has been suspended by the department head. {/* Inform student of suspension */}
          </p> {/* Close explanation */}
          <p className="text-gray-600 text-sm"> {/* Contact instructions */}
            Please contact the department head for assistance. {/* Provide next steps */}
          </p> {/* Close contact instructions */}
          {profile?.ban_reason && ( // Check if a ban reason was provided by the department head
            <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg"> {/* Styled container for ban reason */}
              <p className="text-xs font-semibold text-red-800 mb-1">Reason:</p> {/* Label for reason */}
              <p className="text-sm text-red-700">{profile.ban_reason}</p> {/* Display the actual ban reason from profile */}
            </div> // Close reason container
          )} {/* Close conditional ban reason display */}
        </div> // Close card container
      </div> // Close full screen container
    ) // Close return statement for suspension screen
  } // Close ban enforcement check

  // ENFORCE FORCED PASSWORD CHANGE — if a student's password was reset by the dept head,
  // block every route and show a "Set a New Password" screen until the student complies.
  // Department heads are never intercepted here (allowedRoles check).
  // Banned students see the suspension screen above first (ban check comes before this).
  if (mustChangePassword && allowedRoles?.includes('student')) { // Check if the student has a pending forced password change and this is a student route
    return ( // Render the full-page forced password change form instead of the requested page
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6"> {/* Full-screen container matching the ban screen background */}
        <div className="bg-white p-8 rounded-lg shadow-lg max-w-md w-full"> {/* White card matching ETMS card style */}

          {/* Header with Lock icon */}
          <div className="flex flex-col items-center mb-6"> {/* Centered header column */}
            <Lock size={48} className="text-indigo-600 mb-3" /> {/* Large lock icon in indigo signalling a security action */}
            <h1 className="text-2xl font-bold text-gray-900 text-center">Set a New Password</h1> {/* Page heading */}
            <p className="text-sm text-gray-600 text-center mt-2"> {/* Explanation paragraph */}
              Your password was reset by the department head. Choose a new password to continue. {/* Tell the student why they see this screen */}
            </p> {/* End explanation */}
          </div> {/* End header */}

          {/* New Password input */}
          <div className="mb-4"> {/* Input group container */}
            <label className="block text-sm font-medium text-gray-700 mb-1"> {/* Label for new password field */}
              New Password {/* Field label text */}
            </label> {/* End label */}
            <div className="relative"> {/* Relative container to position the show/hide toggle inside the input */}
              <input
                type={showNew ? 'text' : 'password'} // Toggle between plain text and obscured depending on showNew state
                value={newPassword} // Bind input to newPassword state
                onChange={(e) => setNewPassword(e.target.value)} // Update newPassword state on each keystroke
                placeholder="Minimum 8 characters" // Hint about the minimum length requirement
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 pr-10" // Full-width styled input with right padding for the toggle button
              />
              <button
                type="button" // Prevent accidental form submission
                onClick={() => setShowNew((v) => !v)} // Toggle showNew to reveal or hide password characters
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600" // Position toggle inside the input on the right
                aria-label={showNew ? 'Hide password' : 'Show password'} // Accessibility label
              >
                {showNew ? <EyeOff size={18} /> : <Eye size={18} />} {/* Show EyeOff when visible, Eye when hidden */}
              </button> {/* End show/hide toggle */}
            </div> {/* End relative wrapper */}
          </div> {/* End New Password input group */}

          {/* Confirm New Password input */}
          <div className="mb-4"> {/* Input group container */}
            <label className="block text-sm font-medium text-gray-700 mb-1"> {/* Label for confirm password field */}
              Confirm New Password {/* Field label text */}
            </label> {/* End label */}
            <div className="relative"> {/* Relative container for the show/hide toggle */}
              <input
                type={showConfirm ? 'text' : 'password'} // Toggle between plain text and obscured depending on showConfirm state
                value={confirmPassword} // Bind input to confirmPassword state
                onChange={(e) => setConfirmPassword(e.target.value)} // Update confirmPassword state on each keystroke
                placeholder="Repeat your new password" // Hint to re-enter the same password
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 pr-10" // Full-width styled input with right padding
              />
              <button
                type="button" // Prevent accidental form submission
                onClick={() => setShowConfirm((v) => !v)} // Toggle showConfirm to reveal or hide confirm password
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600" // Positioned inside input on the right
                aria-label={showConfirm ? 'Hide password' : 'Show password'} // Accessibility label
              >
                {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />} {/* Toggle icon */}
              </button> {/* End show/hide toggle */}
            </div> {/* End relative wrapper */}
          </div> {/* End Confirm New Password input group */}

          {/* Inline error message */}
          {pwError && ( // Only render the error box when there is an error message to display
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg"> {/* Styled error container */}
              <p className="text-sm text-red-700">{pwError}</p> {/* Display the validation or server error text */}
            </div> // End error container
          )} {/* End conditional error display */}

          {/* Save Password button */}
          <button
            onClick={handleSetNewPassword} // Trigger validation and password update on click
            disabled={pwLoading} // Disable while the save request is in flight to prevent double submissions
            className="w-full px-4 py-3 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed" // Full-width indigo primary action button with disabled styling
          >
            {pwLoading ? 'Saving...' : 'Save Password'} {/* Show "Saving..." during the request to give clear feedback */}
          </button> {/* End Save Password button */}

          {/* Sign out link — ensures the student is never trapped if they cannot complete the flow */}
          <div className="text-center mt-4"> {/* Centered container for the sign-out link */}
            <button
              onClick={signOut} // Call signOut from AuthContext to end the session and redirect to login
              className="text-sm text-gray-500 underline hover:text-gray-700" // Subtle text link styling
            >
              Sign out {/* Label for the escape hatch */}
            </button> {/* End sign-out button */}
          </div> {/* End sign-out container */}

        </div> {/* End white card */}
      </div> // End full-screen container
    ) // Close return statement for forced password change screen
  } // Close mustChangePassword enforcement check

  return children // Render the target page component if all authentication, authorization, ban, and forced-change checks successfully pass
} // Close ProtectedRoute component definition block

export default ProtectedRoute // Export ProtectedRoute component as default to enable modular route registration in App.jsx
