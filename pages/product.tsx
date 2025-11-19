"use client"

import { useState, useEffect, FormEvent } from 'react';
import { useAuth } from '@clerk/nextjs';
import { Protect, UserButton } from '@clerk/nextjs';

interface Patient {
    id: number;
    name: string;
    date_of_birth: string;
}

interface Report {
    report_id: number;
    date: string;
    title: string;
    content: string;
    referenced_tests: string;
    is_relevant: boolean;
    reason: string;
}

interface AnalysisResult {
    summary: string;
    reports: Report[];
}

function MedicalRecordsForm() {
    const { getToken } = useAuth();

    // State
    const [patients, setPatients] = useState<Patient[]>([]);
    const [selectedPatientId, setSelectedPatientId] = useState<number | null>(null);
    const [query, setQuery] = useState('');
    const [summary, setSummary] = useState('');
    const [reports, setReports] = useState<Report[]>([]);
    const [loading, setLoading] = useState(false);
    const [loadingPatients, setLoadingPatients] = useState(true);

    // Fetch patients on mount
    useEffect(() => {
        async function fetchPatients() {
            try {
                const jwt = await getToken();
                const response = await fetch('/api/medical-records/patients', {
                    headers: {
                        Authorization: `Bearer ${jwt}`,
                    },
                });
                const data = await response.json();
                setPatients(data.patients);
                if (data.patients.length > 0) {
                    setSelectedPatientId(data.patients[0].id);
                }
            } catch (error) {
                console.error('Error fetching patients:', error);
            } finally {
                setLoadingPatients(false);
            }
        }
        fetchPatients();
    }, [getToken]);

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();
        if (!selectedPatientId) return;

        setSummary('');
        setReports([]);
        setLoading(true);

        try {
            const jwt = await getToken();
            if (!jwt) {
                setSummary('Authentication required');
                setLoading(false);
                return;
            }

            const response = await fetch('/api/medical-records/analyze', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${jwt}`,
                },
                body: JSON.stringify({
                    patient_id: selectedPatientId,
                    query,
                }),
            });

            const data: AnalysisResult = await response.json();
            setSummary(data.summary);
            setReports(data.reports);
        } catch (error) {
            console.error('Error analyzing records:', error);
            setSummary('Error analyzing patient records');
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="container mx-auto px-4 py-12 max-w-6xl">
            <h1 className="text-4xl font-bold text-gray-900 dark:text-gray-100 mb-8">
                Medical Records Assistant
            </h1>

            <form onSubmit={handleSubmit} className="space-y-6 bg-white dark:bg-gray-800 rounded-xl shadow-lg p-8 mb-8">
                <div className="space-y-2">
                    <label htmlFor="patient" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Select Patient
                    </label>
                    {loadingPatients ? (
                        <div className="text-gray-500">Loading patients...</div>
                    ) : (
                        <select
                            id="patient"
                            required
                            value={selectedPatientId || ''}
                            onChange={(e) => setSelectedPatientId(Number(e.target.value))}
                            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                        >
                            {patients.map((patient) => (
                                <option key={patient.id} value={patient.id}>
                                    {patient.name} (ID: {patient.id})
                                </option>
                            ))}
                        </select>
                    )}
                </div>

                <div className="space-y-2">
                    <label htmlFor="query" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        What are you looking for?
                    </label>
                    <textarea
                        id="query"
                        required
                        rows={3}
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                        placeholder="e.g., cardiac issues, abnormal blood work, recent chest pain..."
                    />
                </div>

                <button 
                    type="submit" 
                    disabled={loading || !selectedPatientId}
                    className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold py-3 px-6 rounded-lg transition-colors duration-200"
                >
                    {loading ? 'Analyzing Records...' : '🔍 Analyze Records'}
                </button>
            </form>

            {summary && (
                <section className="mb-8 bg-gray-50 dark:bg-gray-800 rounded-xl shadow-lg p-8">
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-4">
                        📋 Summary
                    </h2>
                    <p className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap">{summary}</p>
                </section>
            )}

            {reports.length > 0 && (
                <section className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-8">
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-6">
                        📄 All Reports with Relevance Analysis
                    </h2>
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                            <thead className="bg-gray-50 dark:bg-gray-900">
                                <tr>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        ID
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        Date
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        Title
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        Content
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        Referenced Tests
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        Relevant?
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        Reason
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                                {reports.map((report) => (
                                    <tr key={report.report_id} className={report.is_relevant ? 'bg-green-50 dark:bg-green-900/10' : ''}>
                                        <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-gray-100">
                                            {report.report_id}
                                        </td>
                                        <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                                            {report.date}
                                        </td>
                                        <td className="px-4 py-4 text-sm text-gray-900 dark:text-gray-100">
                                            {report.title}
                                        </td>
                                        <td className="px-4 py-4 text-sm text-gray-500 dark:text-gray-400 max-w-md">
                                            <div className="line-clamp-3" title={report.content}>
                                                {report.content.length > 100 
                                                    ? `${report.content.substring(0, 100)}...` 
                                                    : report.content}
                                            </div>
                                        </td>
                                        <td className="px-4 py-4 text-sm text-gray-500 dark:text-gray-400 max-w-xs">
                                            <div className="line-clamp-2" title={report.referenced_tests}>
                                                {report.referenced_tests}
                                            </div>
                                        </td>
                                        <td className="px-4 py-4 whitespace-nowrap text-sm">
                                            {report.is_relevant ? (
                                                <span className="text-green-600 dark:text-green-400 font-semibold">✅ YES</span>
                                            ) : (
                                                <span className="text-red-600 dark:text-red-400 font-semibold">❌ NO</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-4 text-sm text-gray-700 dark:text-gray-300 max-w-xs">
                                            {report.reason}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}
        </div>
    );
}

export default function Product() {
    return (
        <main className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800">
            {/* User Menu in Top Right */}
            <div className="absolute top-4 right-4">
                <UserButton showName={true} />
            </div>

            {/* Subscription Protection */}
            <Protect
                plan="premium_subscription"
                fallback={
                    <div className="container mx-auto px-4 py-12">
                        <header className="text-center mb-12">
                            <h1 className="text-5xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent mb-4">
                                Healthcare Professional Plan
                            </h1>
                            <p className="text-gray-600 dark:text-gray-400 text-lg mb-8">
                                Access intelligent patient record analysis powered by AI
                            </p>
                        </header>
                    </div>
                }
            >
                <MedicalRecordsForm />
            </Protect>
        </main>
    );
}
