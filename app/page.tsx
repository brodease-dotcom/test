'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

interface DetentionCase {
  id: string;
  loadId: string;
  status: string;
  detentionMinutes: number | null;
  detentionAmount: string | null;
  requestedDate: string | null;
  approvedAmount: string | null;
  load: {
    customer: string;
    facility: string;
    driverId: string | null;
  };
}

export default function Home() {
  const [cases, setCases] = useState<DetentionCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filter states
  const [searchLoadId, setSearchLoadId] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterFacility, setFilterFacility] = useState('');
  const [filterDriverId, setFilterDriverId] = useState('');

  // Auth state (simple for MVP)
  const [userEmail, setUserEmail] = useState('');

  useEffect(() => {
    // For MVP, get user email from localStorage or prompt
    const storedEmail = localStorage.getItem('userEmail');
    if (storedEmail) {
      setUserEmail(storedEmail);
      fetchCases(storedEmail);
    }
  }, []);

  const fetchCases = async (email: string, filters: Record<string, string> = {}) => {
    setLoading(true);
    setError('');

    try {
      const params = new URLSearchParams();
      if (filters.load_id) params.set('load_id', filters.load_id);
      if (filters.status) params.set('status', filters.status);
      if (filters.facility) params.set('facility', filters.facility);
      if (filters.driver_id) params.set('driver_id', filters.driver_id);

      const response = await fetch(`/api/cases?${params}`, {
        headers: {
          'X-User-Email': email,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to fetch cases');
      }

      const data = await response.json();
      setCases(data.cases);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = () => {
    if (userEmail) {
      localStorage.setItem('userEmail', userEmail);
      fetchCases(userEmail);
    }
  };

  const handleSearch = () => {
    const filters: Record<string, string> = {};
    if (searchLoadId) filters.load_id = searchLoadId;
    if (filterStatus) filters.status = filterStatus;
    if (filterFacility) filters.facility = filterFacility;
    if (filterDriverId) filters.driver_id = filterDriverId;
    fetchCases(userEmail, filters);
  };

  const handleLogout = () => {
    localStorage.removeItem('userEmail');
    setUserEmail('');
    setCases([]);
  };

  if (!userEmail || !localStorage.getItem('userEmail')) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-lg shadow-md max-w-md w-full">
          <h1 className="text-2xl font-bold mb-6">Detention Pay Tracker</h1>
          <p className="text-gray-600 mb-4">Enter your email to access the system</p>
          <input
            type="email"
            placeholder="your.email@company.com"
            value={userEmail}
            onChange={(e) => setUserEmail(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-md mb-4"
            onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
          />
          <button
            onClick={handleLogin}
            className="w-full bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
          >
            Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-900">Detention Pay Tracker</h1>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600">{userEmail}</span>
            <button
              onClick={handleLogout}
              className="text-sm text-red-600 hover:text-red-700"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Search and Filters */}
        <div className="bg-white p-6 rounded-lg shadow-md mb-6">
          <h2 className="text-lg font-semibold mb-4">Search & Filter</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            <input
              type="text"
              placeholder="Load ID"
              value={searchLoadId}
              onChange={(e) => setSearchLoadId(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-md"
            />
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-md"
            >
              <option value="">All Statuses</option>
              <option value="IDENTIFIED">Identified</option>
              <option value="REQUESTED">Requested</option>
              <option value="APPROVED">Approved</option>
              <option value="INVOICED">Invoiced</option>
              <option value="PAID">Paid</option>
              <option value="ENTERED_IN_TMS">Entered in TMS</option>
              <option value="DRIVER_PAID">Driver Paid</option>
            </select>
            <input
              type="text"
              placeholder="Facility"
              value={filterFacility}
              onChange={(e) => setFilterFacility(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-md"
            />
            <input
              type="text"
              placeholder="Driver ID"
              value={filterDriverId}
              onChange={(e) => setFilterDriverId(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-md"
            />
            <button
              onClick={handleSearch}
              className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
            >
              Search
            </button>
          </div>
        </div>

        {/* Cases List */}
        {loading ? (
          <div className="text-center py-8">
            <p className="text-gray-600">Loading...</p>
          </div>
        ) : error ? (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md">
            {error}
          </div>
        ) : cases.length === 0 ? (
          <div className="bg-white p-8 rounded-lg shadow-md text-center">
            <p className="text-gray-600">No detention cases found</p>
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow-md overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Load ID
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Customer
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Facility
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Minutes
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Amount
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {cases.map((c) => (
                  <tr key={c.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {c.loadId}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {c.load.customer}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {c.load.facility}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(c.status)}`}>
                        {c.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {c.detentionMinutes || '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {c.detentionAmount ? `$${c.detentionAmount}` : '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <Link
                        href={`/cases/${c.id}`}
                        className="text-blue-600 hover:text-blue-800"
                      >
                        View Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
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
