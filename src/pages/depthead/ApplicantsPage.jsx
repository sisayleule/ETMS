import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { fetchApplicants, banStudent, unbanStudent, deleteStudent } from '../../lib/depthead/applicantService'
import { Key, CheckCircle, X } from 'lucide-react' // Import Key icon for Reset PW button, CheckCircle for success view, X for modal close button
import { resetStudentPassword } from '../../lib/depthead/studentAccountService' // Import the Edge Function wrapper for resetting a student's password

function ApplicantsPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [students, setStudents] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)

  const [actioningId, setActioningId] = useState(null)
  const [banModal, setBanModal] = useState(null)
  const [banReason, setBanReason] = useState('')
  const [deleteModal, setDeleteModal] = useState(null)
  const [deleteReason, setDeleteReason] = useState('')

  // --- Reset Password state ---
  const [resetModal, setResetModal] = useState(null) // Holds the student object whose password is being reset; null means modal is closed
  const [resetPwState, setResetPwState] = useState('idle') // Tracks the modal phase: 'idle' | 'loading' | 'success' | 'error'
  const [tempPassword, setTempPassword] = useState(null) // Holds the generated temp password in memory only — cleared on modal close, never persisted
  const [resetError, setResetError] = useState(null) // Holds an error message to display inside the modal on failure
  const [copied, setCopied] = useState(false) // Tracks whether the copy button was recently clicked for brief "Copied" feedback

  useEffect(() => {
    loadStudents()
  }, [search, statusFilter, page])

  async function loadStudents() {
    setLoading(true)
    const { students: data, totalPages: pages, error: err } = await fetchApplicants({
      search,
      status: statusFilter,
      page,
      limit: 20,
    })
    setStudents(data)
    setTotalPages(pages)
    setError(err?.message || null)
    setLoading(false)
  }

  async function handleBan() {
    if (!banReason.trim()) {
      setError('Ban reason is required')
      return
    }

    if (banModal.id === user.id) {
      setError('You cannot ban yourself')
      return
    }

    setActioningId(banModal.id)
    const { error: err } = await banStudent({
      studentId: banModal.id,
      adminId: user.id,
      reason: banReason,
    })

    if (err) {
      setError(err.message)
    } else {
      setSuccess('Student banned successfully')
      setBanModal(null)
      setBanReason('')
      loadStudents()
      setTimeout(() => setSuccess(null), 3000)
    }
    setActioningId(null)
  }

  async function handleUnban(student) {
    if (student.id === user.id) {
      setError('You cannot unban yourself')
      return
    }

    setActioningId(student.id)
    const { error: err } = await unbanStudent({
      studentId: student.id,
      adminId: user.id,
    })

    if (err) {
      setError(err.message)
    } else {
      setSuccess('Student unbanned successfully')
      loadStudents()
      setTimeout(() => setSuccess(null), 3000)
    }
    setActioningId(null)
  }

  async function handleDelete() {
    if (!deleteReason.trim()) { // Check if deletion reason field is empty
      setError('Deletion reason is required') // Show error message requiring reason input
      return // Exit function without proceeding
    } // End reason validation check

    if (deleteModal.id === user.id) {
      setError('You cannot delete yourself')
      return
    }

    setActioningId(deleteModal.id)
    const { error: err } = await deleteStudent({
      studentId: deleteModal.id,
      adminId: user.id,
      reason: deleteReason,
    })

    if (err) { // Check if the deleteStudent function returned an error
      setError(err.message) // Display the error message to department head
    } else { // If deactivation succeeded without errors
      setSuccess('Student account deactivated successfully') // Changed success message from "deleted" to "deactivated" to reflect reality
      setDeleteModal(null) // Close the modal by clearing deleteModal state
      setDeleteReason('') // Clear the reason input field
      loadStudents() // Refresh the students list to show updated status
      setTimeout(() => setSuccess(null), 3000) // Auto-hide success message after 3 seconds
    } // End error check
    setActioningId(null) // Clear the actioning ID to re-enable buttons
  } // End handleDelete function

  // closeResetModal — resets ALL reset-password state so the temp password is wiped from memory immediately
  function closeResetModal() { // Define function to safely close the reset modal and clear all sensitive state
    setResetModal(null) // Clear the student reference so the modal unmounts
    setResetPwState('idle') // Reset the modal phase back to idle for next use
    setTempPassword(null) // Wipe the temp password from component state — it is never stored anywhere else
    setResetError(null) // Clear any error message
    setCopied(false) // Reset the copy button feedback state
  } // End closeResetModal function

  // handleResetPassword — calls the Edge Function and updates modal state accordingly
  async function handleResetPassword() { // Define async function that runs when the dept head confirms the reset
    setResetPwState('loading') // Enter loading state to disable buttons and show "Resetting..." label
    setResetError(null) // Clear any previous error before the new attempt

    const { tempPassword: pw, error: err } = await resetStudentPassword(resetModal.id) // Call the Edge Function wrapper with the student's UUID

    if (err) { // Check if the call returned an error (either invoke-level or function-level)
      setResetPwState('error') // Enter error state so the modal shows the error and allows retry
      setResetError(err.message || 'Something went wrong. Please try again.') // Store the error message for inline display
      return // Exit without updating tempPassword
    } // End error handling

    setTempPassword(pw) // Store the returned temp password in component state only — never logged or persisted
    setResetPwState('success') // Enter success state to show the result view
  } // End handleResetPassword function

  // handleCopy — writes the temp password to the clipboard and briefly shows "Copied" feedback
  async function handleCopy() { // Define async function for the copy button
    if (!tempPassword) return // Guard: do nothing if tempPassword is somehow null
    try { // Wrap clipboard write in try-catch since it may fail in insecure contexts
      await navigator.clipboard.writeText(tempPassword) // Copy the temp password to the system clipboard
      setCopied(true) // Switch button label to "Copied ✓"
      setTimeout(() => setCopied(false), 2000) // Revert button label back to "Copy" after 2 seconds
    } catch { // Catch clipboard errors silently — user can still select and copy manually
      setCopied(false) // Reset state if copy failed
    } // End try-catch
  } // End handleCopy function

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Applicants</h1>
          <p className="mt-2 text-gray-600">Manage all student accounts</p>
        </div>

        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-6 bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg">
            {success}
          </div>
        )}

        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <input
                type="text"
                placeholder="Search by name, ID, or email..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <div>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value)
                  setPage(1)
                }}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">All Students</option>
                <option value="active">Active Only</option>
                <option value="banned">Banned Only</option>
              </select>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading students...</p>
          </div>
        ) : students.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <p>No students found</p>
          </div>
        ) : (
          <>
            <div className="bg-white rounded-lg shadow-md overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Student</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Contact</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Registered</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {students.map((student) => (
                    <tr key={student.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <div className="flex items-center">
                          {student.profile_photo ? (
                            <img src={student.profile_photo} alt="" className="h-10 w-10 rounded-full object-cover" />
                          ) : (
                            <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-semibold">
                              {student.full_name?.charAt(0) || '?'}
                            </div>
                          )}
                          <div className="ml-4">
                            <div className="text-sm font-medium text-gray-900">{student.full_name}</div>
                            <div className="text-sm text-gray-500">{student.student_id_number}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-gray-900">{student.email}</div>
                        <div className="text-sm text-gray-500">{student.phone_number}</div>
                      </td>
                      <td className="px-6 py-4">
                        {student.account_status === 'banned' || student.is_banned ? ( // Check NEW account_status column first, fallback to legacy is_banned for backwards compatibility
                          <span className="px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-red-100 text-red-800">
                            Banned
                          </span>
                        ) : ( // If account is not banned, show active status
                          <span className="px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">
                            Active
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500">
                        {new Date(student.created_at).toLocaleDateString()}
                      </td>
                      {/* Actions cell — changed wrapper from space-x-2 to flex flex-wrap so buttons wrap on narrow widths instead of overflowing */}
                      <td className="px-6 py-4 text-sm font-medium flex flex-wrap gap-x-2 gap-y-1 items-center"> {/* Changed: flex flex-wrap gap-x-2 gap-y-1 items-center replaces space-x-2 to allow wrapping */}
                        <button
                          onClick={() => navigate(`/depthead/applicants/${student.id}`)} // Navigate to detailed student profile view page
                          className="text-blue-600 hover:text-blue-900"
                        >
                          View
                        </button>
                        {!(student.account_status === 'banned' || student.is_banned) ? ( // Check if student is currently NOT banned using NEW account_status column with legacy fallback
                          <button
                            onClick={() => setBanModal(student)} // Open ban confirmation modal with student data
                            disabled={actioningId === student.id} // Disable button while action is in progress
                            className="text-yellow-600 hover:text-yellow-900 disabled:opacity-50"
                          >
                            Ban
                          </button>
                        ) : ( // If student is currently banned, show unban button instead
                          <button
                            onClick={() => handleUnban(student)} // Execute unban action immediately
                            disabled={actioningId === student.id} // Disable button while action is in progress
                            className="text-green-600 hover:text-green-900 disabled:opacity-50"
                          >
                            Unban
                          </button>
                        )}
                        <button
                          onClick={() => setDeleteModal(student)} // Open deactivate confirmation modal with student data
                          disabled={actioningId === student.id} // Disable button while action is in progress
                          className="text-red-600 hover:text-red-900 disabled:opacity-50"
                        >
                          Deactivate {/* Changed label from "Delete" to "Deactivate" to accurately reflect client-side limitation */}
                        </button>
                        {/* Reset PW button — only shown for student role rows, never for department head rows */}
                        {student.role !== 'departmentHead' && ( // Guard: only render for student accounts, not dept head accounts
                          <button
                            onClick={() => setResetModal(student)} // Open the reset password confirmation modal with this student's data
                            disabled={actioningId === student.id} // Disable while another action (ban/unban/deactivate) is in progress for this row
                            className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-900 disabled:opacity-50" // Neutral indigo color matching ETMS palette; inline-flex to align icon and label
                          >
                            <Key size={14} /> {/* Key icon from lucide-react indicating password reset action */}
                            Reset PW {/* Short label to keep the Actions column compact */}
                          </button>
                        )} {/* End Reset PW button conditional render */}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="mt-6 flex items-center justify-between">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50"
                >
                  Previous
                </button>
                <span className="text-sm text-gray-700">
                  Page {page} of {totalPages}
                </span>
                <button
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}

        {banModal && ( // Check if ban modal state contains student data to display modal
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"> {/* Translucent dark backdrop with blur — dims and softens page content behind modal while keeping it visibly present */}
            <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Ban Student</h3>
              <p className="text-sm text-gray-600 mb-2">
                Please provide the reason for banning this student. This reason will be sent to the student as a notification.
              </p>
              <p className="text-sm text-gray-700 mb-4">
                You are about to ban <strong>{banModal.full_name}</strong>.
              </p>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Reason for Ban (Required) *
              </label>
              <textarea
                value={banReason}
                onChange={(e) => setBanReason(e.target.value)}
                rows={4}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                placeholder="Examples:&#10;- Violation of ETMS rules&#10;- Submission of false information&#10;- Academic misconduct&#10;- Inappropriate behavior&#10;- Other"
              />
              <div className="mt-4 flex justify-end gap-3">
                <button
                  onClick={() => {
                    setBanModal(null)
                    setBanReason('')
                    setError(null)
                  }}
                  className="px-4 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400"
                >
                  Cancel
                </button>
                <button
                  onClick={handleBan}
                  disabled={actioningId === banModal.id || !banReason.trim()}
                  className="px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 disabled:opacity-50"
                >
                  {actioningId === banModal.id ? 'Banning...' : 'Ban Student'}
                </button>
              </div>
            </div>
          </div>
        )}

        {deleteModal && ( // Check if delete modal state contains student data to display modal
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"> {/* Translucent dark backdrop with blur — dims and softens page content behind modal while keeping it visibly present */}
            <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6"> {/* Modal container card */}
              <h3 className="text-lg font-semibold text-red-900 mb-4">Deactivate Account</h3> {/* Changed title from "Delete Student" to "Deactivate Account" to accurately reflect action */}
              <p className="text-sm text-gray-600 mb-2">
                Deactivating this account will prevent the student from accessing ETMS. {/* Updated message to reflect deactivation not deletion */}
              </p>
              <p className="text-sm text-gray-700 mb-4">
                You are about to deactivate the account for <strong>{deleteModal.full_name}</strong>. {/* Show student name in confirmation */}
              </p>
              <p className="text-sm text-red-600 mb-4">
                The student will not be able to log in or use any ETMS features while deactivated. You can reverse this action using the Unban button. {/* Clarify that this is reversible unlike permanent deletion */}
              </p>
              <p className="text-xs text-gray-500 mb-4">
                Note: This does not permanently delete the student's data or Supabase Auth account. For true permanent deletion, a server-side Edge Function is required. {/* Flag the client-side limitation clearly */}
              </p>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Reason for Deactivation (Required) * {/* Updated label from "Deletion" to "Deactivation" */}
              </label>
              <textarea
                value={deleteReason} // Bind textarea to deleteReason state
                onChange={(e) => setDeleteReason(e.target.value)} // Update state on input change
                rows={4} // Set textarea height to 4 rows
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500" // Styling for textarea input
                placeholder="Examples:&#10;- Duplicate account&#10;- Student graduated&#10;- Requested account removal&#10;- Incorrect registration&#10;- Policy violation&#10;- Other" // Provide example reasons as placeholder
              />
              <div className="mt-4 flex justify-end gap-3"> {/* Button container with spacing */}
                <button
                  onClick={() => { // Define cancel button click handler
                    setDeleteModal(null) // Close modal by clearing deleteModal state
                    setDeleteReason('') // Clear the reason input field
                    setError(null) // Clear any existing error messages
                  }} // End onClick handler
                  className="px-4 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400" // Styling for cancel button
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete} // Execute deactivation action on click
                  disabled={actioningId === deleteModal.id || !deleteReason.trim()} // Disable button if action in progress or reason is empty
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50" // Styling for deactivate button
                >
                  {actioningId === deleteModal.id ? 'Deactivating...' : 'Deactivate Account'} {/* Show loading text during action, changed from "Delete Permanently" to "Deactivate Account" */}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ===== RESET PASSWORD MODAL ===== */}
        {resetModal && ( // Render the reset password modal only when a student has been selected for password reset
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4" // Translucent blurred backdrop matching all other modals in this page
            onClick={closeResetModal} // Clicking the backdrop closes the modal and wipes the temp password from memory
          >
            <div
              className="bg-white rounded-lg shadow-xl max-w-md w-full p-6" // Card container matching existing modal card style
              onClick={(e) => e.stopPropagation()} // Stop backdrop click from propagating when user clicks inside the card
            >

              {/* ---- SUCCESS VIEW: shown after the Edge Function returns a temp password ---- */}
              {resetPwState === 'success' ? ( // Check if the Edge Function call succeeded and returned a temp password
                <> {/* Fragment wrapper for success view content */}
                  {/* Success header */}
                  <div className="flex items-center justify-between mb-4"> {/* Row containing title and close button */}
                    <div className="flex items-center gap-2"> {/* Group icon and title together */}
                      <CheckCircle size={20} className="text-green-600" /> {/* Green checkmark icon indicating success */}
                      <h3 className="text-lg font-semibold text-gray-900">Temporary Password Generated</h3> {/* Success modal title */}
                    </div> {/* End title group */}
                    <button
                      onClick={closeResetModal} // Close button clears all state including the temp password
                      className="text-gray-400 hover:text-gray-600 transition-colors" // Subtle close button styling
                      aria-label="Close" // Accessibility label for screen readers
                    >
                      <X size={20} /> {/* X icon for the close button */}
                    </button>
                  </div> {/* End success header row */}

                  {/* Student identity line */}
                  <p className="text-sm text-gray-700 mb-4"> {/* Student identification text */}
                    Password reset for <strong>{resetModal.full_name}</strong>{' '} {/* Student name in bold */}
                    (<code className="font-mono bg-gray-100 px-1 rounded text-xs">{resetModal.student_id_number}</code>) {/* Student ID in monospace box */}
                  </p> {/* End student identity line */}

                  {/* Temp password display box */}
                  <div className="font-mono text-lg bg-gray-100 rounded-lg p-4 text-center tracking-widest select-all mb-3"> {/* Large monospaced box; select-all lets the user triple-click to select the full password */}
                    {tempPassword} {/* Display the temp password from state — only lives here, never logged or stored */}
                  </div> {/* End password display box */}

                  {/* Copy button */}
                  <button
                    onClick={handleCopy} // Write the temp password to the clipboard
                    className="w-full mb-4 px-4 py-2 bg-indigo-50 border border-indigo-200 text-indigo-700 rounded-lg hover:bg-indigo-100 transition-colors font-medium text-sm" // Subtle indigo style for secondary action
                  >
                    {copied ? 'Copied ✓' : 'Copy'} {/* Toggle between "Copy" and brief "Copied ✓" feedback */}
                  </button> {/* End copy button */}

                  {/* Warning line */}
                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-3 mb-6"> {/* Amber warning box for visibility */}
                    ⚠️ Shown only once. Share it with the student privately. They will be asked to choose a new password the first time they log in. {/* Security and UX warning */}
                  </p> {/* End warning line */}

                  {/* Done button */}
                  <button
                    onClick={closeResetModal} // Close the modal and wipe the temp password from memory
                    className="w-full px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium" // Primary indigo action button
                  >
                    Done {/* Label for the close action */}
                  </button> {/* End Done button */}
                </> // End success view fragment
              ) : ( // Otherwise show the confirmation view (idle, loading, or error states)

                /* ---- CONFIRMATION VIEW: idle / loading / error ---- */
                <> {/* Fragment wrapper for confirmation view content */}
                  {/* Confirmation header */}
                  <div className="flex items-center justify-between mb-4"> {/* Row containing title and close button */}
                    <div className="flex items-center gap-2"> {/* Group icon and title together */}
                      <Key size={20} className="text-indigo-600" /> {/* Key icon indicating password reset */}
                      <h3 className="text-lg font-semibold text-gray-900">Reset Password</h3> {/* Modal title */}
                    </div> {/* End title group */}
                    <button
                      onClick={closeResetModal} // Close button clears all state
                      disabled={resetPwState === 'loading'} // Prevent closing during an in-flight request
                      className="text-gray-400 hover:text-gray-600 transition-colors disabled:opacity-50" // Subtle close button with disabled state
                      aria-label="Close" // Accessibility label
                    >
                      <X size={20} /> {/* X icon */}
                    </button>
                  </div> {/* End confirmation header row */}

                  {/* Confirmation body — line 1: student name and ID */}
                  <p className="text-sm text-gray-700 mb-2"> {/* Primary confirmation question */}
                    Generate a new temporary password for{' '} {/* Action description */}
                    <strong>{resetModal.full_name}</strong>{' '} {/* Student name in bold */}
                    (<code className="font-mono bg-gray-100 px-1 rounded text-xs">{resetModal.student_id_number}</code>)? {/* Student ID in monospace box */}
                  </p> {/* End line 1 */}

                  {/* Confirmation body — line 2: immediate effect warning */}
                  <p className="text-sm text-gray-500 mb-4"> {/* Secondary warning about immediate effect */}
                    Their old password will stop working immediately. {/* Inform dept head of the consequence */}
                  </p> {/* End line 2 */}

                  {/* Inline error message — only shown when resetPwState is 'error' */}
                  {resetPwState === 'error' && resetError && ( // Show error message block only when an error was returned
                    <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-3 mb-4"> {/* Styled error box */}
                      {resetError} {/* Display the error message returned by the Edge Function or the invoke call */}
                    </p> // End error message box
                  )} {/* End conditional error display */}

                  {/* Footer buttons */}
                  <div className="flex justify-end gap-3"> {/* Button row aligned to the right */}
                    <button
                      onClick={closeResetModal} // Cancel closes and clears all state
                      disabled={resetPwState === 'loading'} // Prevent cancel during an in-flight request
                      className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors disabled:opacity-50" // Neutral cancel button
                    >
                      Cancel {/* Cancel label */}
                    </button> {/* End Cancel button */}
                    <button
                      onClick={handleResetPassword} // Trigger the Edge Function call
                      disabled={resetPwState === 'loading'} // Prevent double-click while request is in flight
                      className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50 font-medium" // Primary indigo confirm button
                    >
                      {resetPwState === 'loading' ? 'Resetting...' : 'Reset Password'} {/* Show "Resetting..." during load to prevent double-click confusion */}
                    </button> {/* End Reset Password button */}
                  </div> {/* End footer button row */}
                </> // End confirmation view fragment
              )} {/* End resetPwState ternary */}

            </div> {/* End modal card */}
          </div> // End modal backdrop
        )} {/* End resetModal conditional render */}

      </div>
    </div>
  )
}

export default ApplicantsPage
