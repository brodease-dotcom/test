'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';

interface Event {
  id: string;
  eventType: string;
  actor: string;
  oldValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
  createdAt: string;
}

interface DetentionCase {
  id: string;
  loadId: string;
  status: string;
  detentionMinutes: number | null;
  detentionAmount: string | null;
  requestedDate: string | null;
  approvedAmount: string | null;
  approvalReference: string | null;
  invoicedDate: string | null;
  invoiceNumber: string | null;
  paymentDate: string | null;
  paymentReference: string | null;
  tmsEntryDate: string | null;
  driverPaidDate: string | null;
  notes: string | null;
  load: {
    id: string;
    customer: string;
    facility: string;
    driverId: string | null;
    arrivalTime: string | null;
    departureTime: string | null;
  };
  events: Event[];
}

export default function CaseDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [caseData, setCaseData] = useState<DetentionCase | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [userEmail, setUserEmail] = useState('');

  // Transition form
  const [showTransition, setShowTransition] = useState(false);
  const [transitionStatus, setTransitionStatus] = useState('');
  const [transitionFields, setTransitionFields] = useState<Record<string, string>>({});

  useEffect(() => {
    const email = localStorage.getItem('userEmail');
    if (!email) {
      router.push('/');
      return;
    }
    setUserEmail(email);
    fetchCase(email);
  }, [id]);

  const fetchCase = async (email: string) => {
    setLoading(true);
    setError('');

    try {
      const response = await fetch(`/api/cases/${id}`, {
        headers: {
          'X-User-Email': email,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to fetch case');
      }

      const data = await response.json();
      setCaseData(data.case);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleTransition = async () => {
    if (!transitionStatus) {
      alert('Please select a status');
      return;
    }

    try {
      const response = await fetch(`/api/cases/${id}/transition`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Email': userEmail,
        },
        body: JSON.stringify({
          to_status: transitionStatus,
          patch_fields: transitionFields,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to transition');
      }

      setShowTransition(false);
      setTransitionStatus('');
      setTransitionFields({});
      fetchCase(userEmail);
      alert('Status transitioned successfully');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to transition');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-600">Loading...</p>
      </div>
    );
  }

  if (error || !caseData) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-red-50 border border-red-200 text-red-700 px-6 py-4 rounded-md">
          {error || 'Case not found'}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
          <div>
            <Link href="/" className="text-blue-600 hover:text-blue-800 text-sm">
              ← Back to Cases
            </Link>
            <h1 className="text-2xl font-bold text-gray-900 mt-1">
              Case: {caseData.loadId}
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600">{userEmail}</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Case Details */}
          <div className="lg:col-span-2 space-y-6">
            {/* Status Card */}
            <div className="bg-white p-6 rounded-lg shadow-md">
              <div className="flex justify-between items-start mb-4">
                <h2 className="text-lg font-semibold">Current Status</h2>
                <button
                  onClick={() => setShowTransition(!showTransition)}
                  className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 text-sm"
                >
                  Change Status
                </button>
              </div>
              <span className={`inline-block px-3 py-1 text-sm font-semibold rounded-full ${getStatusColor(caseData.status)}`}>
                {caseData.status.replace(/_/g, ' ')}
              </span>

              {/* Transition Form */}
              {showTransition && (
                <div className="mt-4 p-4 border border-gray-200 rounded-md bg-gray-50">
                  <h3 className="font-semibold mb-2">Transition to:</h3>
                  <select
                    value={transitionStatus}
                    onChange={(e) => setTransitionStatus(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-md mb-3"
                  >
                    <option value="">Select new status...</option>
                    {getNextStatuses(caseData.status).map((status) => (
                      <option key={status} value={status}>
                        {status.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>

                  {/* Dynamic fields based on target status */}
                  {transitionStatus === 'APPROVED' && (
                    <div className="space-y-2 mb-3">
                      <input
                        type="number"
                        placeholder="Approved Amount"
                        value={transitionFields.approvedAmount || ''}
                        onChange={(e) => setTransitionFields({ ...transitionFields, approvedAmount: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-md"
                      />
                      <input
                        type="text"
                        placeholder="Approval Reference"
                        value={transitionFields.approvalReference || ''}
                        onChange={(e) => setTransitionFields({ ...transitionFields, approvalReference: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-md"
                      />
                    </div>
                  )}

                  {transitionStatus === 'INVOICED' && (
                    <div className="space-y-2 mb-3">
                      <input
                        type="text"
                        placeholder="Invoice Number"
                        value={transitionFields.invoiceNumber || ''}
                        onChange={(e) => setTransitionFields({ ...transitionFields, invoiceNumber: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-md"
                      />
                    </div>
                  )}

                  {transitionStatus === 'PAID' && (
                    <div className="space-y-2 mb-3">
                      <input
                        type="text"
                        placeholder="Payment Reference"
                        value={transitionFields.paymentReference || ''}
                        onChange={(e) => setTransitionFields({ ...transitionFields, paymentReference: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-md"
                      />
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button
                      onClick={handleTransition}
                      className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700"
                    >
                      Confirm Transition
                    </button>
                    <button
                      onClick={() => setShowTransition(false)}
                      className="bg-gray-300 text-gray-700 px-4 py-2 rounded-md hover:bg-gray-400"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Case Information */}
            <div className="bg-white p-6 rounded-lg shadow-md">
              <h2 className="text-lg font-semibold mb-4">Case Information</h2>
              <dl className="grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-sm font-medium text-gray-500">Load ID</dt>
                  <dd className="text-sm text-gray-900">{caseData.loadId}</dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-gray-500">Customer</dt>
                  <dd className="text-sm text-gray-900">{caseData.load.customer}</dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-gray-500">Facility</dt>
                  <dd className="text-sm text-gray-900">{caseData.load.facility}</dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-gray-500">Driver ID</dt>
                  <dd className="text-sm text-gray-900">{caseData.load.driverId || 'N/A'}</dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-gray-500">Detention Minutes</dt>
                  <dd className="text-sm text-gray-900">{caseData.detentionMinutes || 'N/A'}</dd>
                </div>
                {caseData.detentionAmount && (
                  <div>
                    <dt className="text-sm font-medium text-gray-500">Detention Amount</dt>
                    <dd className="text-sm text-gray-900">${caseData.detentionAmount}</dd>
                  </div>
                )}
                {caseData.approvedAmount && (
                  <div>
                    <dt className="text-sm font-medium text-gray-500">Approved Amount</dt>
                    <dd className="text-sm text-gray-900">${caseData.approvedAmount}</dd>
                  </div>
                )}
                {caseData.invoiceNumber && (
                  <div>
                    <dt className="text-sm font-medium text-gray-500">Invoice Number</dt>
                    <dd className="text-sm text-gray-900">{caseData.invoiceNumber}</dd>
                  </div>
                )}
                {caseData.paymentReference && (
                  <div>
                    <dt className="text-sm font-medium text-gray-500">Payment Reference</dt>
                    <dd className="text-sm text-gray-900">{caseData.paymentReference}</dd>
                  </div>
                )}
              </dl>
              {caseData.notes && (
                <div className="mt-4">
                  <dt className="text-sm font-medium text-gray-500">Notes</dt>
                  <dd className="text-sm text-gray-900 mt-1">{caseData.notes}</dd>
                </div>
              )}
            </div>
          </div>

          {/* Right Column - Timeline */}
          <div className="lg:col-span-1">
            <div className="bg-white p-6 rounded-lg shadow-md">
              <h2 className="text-lg font-semibold mb-4">Timeline</h2>
              <div className="space-y-4">
                {caseData.events.map((event, index) => (
                  <div key={event.id} className="relative pl-8 pb-4">
                    {index < caseData.events.length - 1 && (
                      <div className="absolute left-2 top-4 bottom-0 w-0.5 bg-gray-200"></div>
                    )}
                    <div className="absolute left-0 top-0 w-4 h-4 rounded-full bg-blue-500"></div>
                    <div className="text-xs text-gray-500">
                      {new Date(event.createdAt).toLocaleString()}
                    </div>
                    <div className="text-sm font-medium text-gray-900 mt-1">
                      {event.eventType.replace(/_/g, ' ')}
                    </div>
                    <div className="text-xs text-gray-600">by {event.actor}</div>
                    {event.newValue && (event.newValue as { status?: string }).status && (
                      <div className="text-xs text-gray-500 mt-1">
                        → {(event.newValue as { status: string }).status.replace(/_/g, ' ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function getStatusColor(status: string): string {
  switch (status) {
    case 'IDENTIFIED':
      return 'bg-gray-100 text-gray-800';
    case 'REQUESTED':
      return 'bg-yellow-100 text-yellow-800';
    case 'APPROVED':
      return 'bg-blue-100 text-blue-800';
    case 'INVOICED':
      return 'bg-purple-100 text-purple-800';
    case 'PAID':
      return 'bg-green-100 text-green-800';
    case 'ENTERED_IN_TMS':
      return 'bg-teal-100 text-teal-800';
    case 'DRIVER_PAID':
      return 'bg-green-200 text-green-900';
    default:
      return 'bg-gray-100 text-gray-800';
  }
}

function getNextStatuses(currentStatus: string): string[] {
  const transitions: Record<string, string[]> = {
    IDENTIFIED: ['REQUESTED'],
    REQUESTED: ['APPROVED'],
    APPROVED: ['INVOICED'],
    INVOICED: ['PAID'],
    PAID: ['ENTERED_IN_TMS'],
    ENTERED_IN_TMS: ['DRIVER_PAID'],
    DRIVER_PAID: [],
  };
  return transitions[currentStatus] || [];
}
