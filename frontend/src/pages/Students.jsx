import React, { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  UserPlus,
  Search,
  Filter,
  MoreVertical,
  Phone,
  Mail,
  MapPin,
  Calendar,
  CheckCircle,
  XCircle,
  Edit2,
  Trash2,
  Eye,
  ShieldAlert,
  ArrowUpDown,
  Sparkles,
  Award,
  Camera,
  Upload,
  X,
  Image as ImageIcon
} from 'lucide-react';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

const STANDARD_ARTS = ['Karate', 'Kung Fu', 'Kickboxing', 'Brazilian Jiu-Jitsu (BJJ)', 'Muay Thai', 'Taekwondo', 'Judo', 'Boxing', 'MMA'];

export default function Students() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedBranch, setSelectedBranch] = useState('');
  const [selectedBatch, setSelectedBatch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState(searchParams.get('status') || '');
  const [selectedArt, setSelectedArt] = useState('');

  useEffect(() => {
    const s = searchParams.get('status');
    if (s !== null) {
      setSelectedStatus(s);
    }
  }, [searchParams]);

  // Auxiliary data for dropdowns
  const [branches, setBranches] = useState([]);
  const [batches, setBatches] = useState([]);
  const [instructors, setInstructors] = useState([]);
  const [packages, setPackages] = useState([]);

  // Registration / Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [customArtMode, setCustomArtMode] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    art: 'Karate',
    gender: 'Male',
    email: '',
    phone: '',
    photo: '',
    packageId: '',
    feeAmount: '',
    initialPayment: '',
    isCustomPackage: false,
    customPackageName: '',
    customModel: 'monthly',
    customDurationMonths: 1,
    customDurationDays: 0,
    customClassLimit: 10,
    admissionDate: new Date().toISOString().slice(0, 10)
  });
  const [calculatedExpiry, setCalculatedExpiry] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Live Camera & Photo Upload states
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
    setCameraError('');
  };

  const startCamera = async () => {
    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 640 }, facingMode: 'user' },
        audio: false
      });
      streamRef.current = stream;
      setIsCameraActive(true);
    } catch (err) {
      console.error('Camera access error:', err);
      setCameraError('Unable to access webcam. Please check camera permissions in your browser.');
      setIsCameraActive(false);
    }
  };

  useEffect(() => {
    if (isCameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [isCameraActive]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    const size = Math.min(video.videoWidth || 400, video.videoHeight || 400);
    canvas.width = 360;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');
    const startX = ((video.videoWidth || 400) - size) / 2;
    const startY = ((video.videoHeight || 400) - size) / 2;
    ctx.drawImage(video, startX, startY, size, size, 0, 0, 360, 360);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setFormData(prev => ({ ...prev, photo: dataUrl }));
    stopCamera();
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert('Please select a valid image file (PNG, JPG, JPEG, WEBP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 400;
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > maxDim) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          }
        } else {
          if (height > maxDim) {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setFormData(prev => ({ ...prev, photo: compressedDataUrl }));
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const removePhoto = () => {
    setFormData(prev => ({ ...prev, photo: '' }));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const { isAdmin } = useAuth();

  const loadData = async () => {
    setLoading(true);
    try {
      const [stRes, brRes, baRes, instRes, pkgRes] = await Promise.all([
        api.getStudents({
          search: search || undefined,
          branch: selectedBranch || undefined,
          batch: selectedBatch || undefined,
          status: selectedStatus || undefined,
          art: selectedArt || undefined
        }),
        api.getBranches(),
        api.getBatches(),
        api.getInstructors(),
        api.getPackages()
      ]);

      if (stRes.success) setStudents(stRes.data);
      if (brRes.success) setBranches(brRes.data);
      if (baRes.success) setBatches(baRes.data);
      if (instRes.success) setInstructors(instRes.data);
      if (pkgRes.success) setPackages(pkgRes.data);
    } catch (err) {
      console.error('Error loading students data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedBranch, selectedBatch, selectedStatus, selectedArt]);

  // Handle search with debounce or button
  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadData();
  };

  // Preview date calculation when package or admission date changes in modal
  useEffect(() => {
    if (formData.admissionDate) {
      if (formData.packageId === 'custom' || formData.isCustomPackage) {
        const months = Number(formData.customDurationMonths || 1);
        const days = Number(formData.customDurationDays || 0);
        api.calculateDates(formData.admissionDate, months, days)
          .then(res => {
            if (res.success) setCalculatedExpiry(res.expiryDate);
          })
          .catch(() => {});
      } else if (formData.packageId) {
        const selectedPkg = packages.find(p => String(p._id) === String(formData.packageId));
        if (selectedPkg) {
          api.calculateDates(formData.admissionDate, selectedPkg.durationMonths, selectedPkg.durationDays)
            .then(res => {
              if (res.success) setCalculatedExpiry(res.expiryDate);
            })
            .catch(() => {});
        }
      }
    }
  }, [formData.packageId, formData.isCustomPackage, formData.customDurationMonths, formData.customDurationDays, formData.admissionDate, packages]);

  const handlePackageChange = (pkgId) => {
    if (pkgId === 'custom') {
      setFormData(prev => ({
        ...prev,
        packageId: 'custom',
        isCustomPackage: true,
        customPackageName: 'Customized Martial Arts Package',
        customModel: 'monthly',
        customDurationMonths: 1,
        customDurationDays: 0,
        customClassLimit: 10,
        feeAmount: prev.feeAmount || '150',
        initialPayment: prev.initialPayment || prev.feeAmount || '150'
      }));
    } else {
      const selectedPkg = packages.find(p => String(p._id) === String(pkgId));
      const fee = selectedPkg ? String(selectedPkg.feeAmount) : '';
      setFormData(prev => ({
        ...prev,
        packageId: pkgId,
        isCustomPackage: false,
        feeAmount: fee,
        initialPayment: fee
      }));
    }
  };

  const handleCloseModal = () => {
    stopCamera();
    setIsModalOpen(false);
  };

  const handleOpenRegister = () => {
    setEditingStudent(null);
    setFormError('');
    setCalculatedExpiry('');
    setCustomArtMode(false);
    stopCamera();
    const firstPkg = packages[0];
    const defaultFee = firstPkg ? String(firstPkg.feeAmount) : '120';
    setFormData({
      name: '',
      art: 'Karate',
      gender: 'Male',
      email: '',
      phone: '',
      photo: '',
      packageId: firstPkg?._id || '',
      feeAmount: defaultFee,
      initialPayment: defaultFee,
      isCustomPackage: false,
      customPackageName: '',
      customModel: 'monthly',
      customDurationMonths: 1,
      customDurationDays: 0,
      customClassLimit: 10,
      admissionDate: new Date().toISOString().slice(0, 10)
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (student) => {
    setEditingStudent(student);
    setFormError('');
    setCalculatedExpiry('');
    stopCamera();
    const isStandard = STANDARD_ARTS.includes(student.art);
    setCustomArtMode(!isStandard && Boolean(student.art));
    const curPkg = student.currentPackage;
    const curMem = student.currentMembership;
    const fee = curMem ? String(curMem.packageAmount) : (curPkg ? String(curPkg.feeAmount) : '120');
    const paid = curMem ? String(curMem.totalPaid) : fee;
    setFormData({
      name: student.name || '',
      art: student.art || 'Karate',
      gender: student.gender || 'Male',
      email: student.email || '',
      phone: student.phone || '',
      photo: student.photo || '',
      packageId: curPkg?._id || curPkg || (packages[0]?._id || ''),
      feeAmount: fee,
      initialPayment: paid,
      isCustomPackage: !curPkg && Boolean(curMem),
      customPackageName: curMem?.packageName || '',
      customModel: curMem?.classLimit ? 'class_pack' : 'monthly',
      customDurationMonths: 1,
      customDurationDays: 0,
      customClassLimit: curMem?.classLimit || 10,
      admissionDate: student.joiningDate ? student.joiningDate.slice(0, 10) : new Date().toISOString().slice(0, 10)
    });
    setIsModalOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);

    try {
      const payload = {
        name: formData.name,
        art: formData.art,
        gender: formData.gender,
        email: formData.email,
        phone: formData.phone,
        photo: formData.photo || '',
        packageId: formData.packageId,
        customFeeAmount: formData.feeAmount ? Number(formData.feeAmount) : null,
        initialPayment: formData.initialPayment ? Number(formData.initialPayment) : null,
        customPackageName: formData.isCustomPackage ? formData.customPackageName : undefined,
        customDurationMonths: formData.isCustomPackage ? Number(formData.customDurationMonths) : undefined,
        customDurationDays: formData.isCustomPackage ? Number(formData.customDurationDays) : undefined,
        customClassLimit: (formData.isCustomPackage && formData.customModel === 'class_pack') ? Number(formData.customClassLimit) : undefined,
        admissionDate: formData.admissionDate,
        joiningDate: formData.admissionDate
      };

      if (editingStudent) {
        await api.updateStudent(editingStudent._id, payload);
      } else {
        await api.createStudent(payload);
      }
      handleCloseModal();
      loadData();
    } catch (err) {
      setFormError(err.message || 'Operation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (student) => {
    const nextStatus = student.status === 'active' ? 'inactive' : 'active';
    if (!window.confirm(`Are you sure you want to ${nextStatus === 'active' ? 'activate' : 'deactivate'} student ${student.name}?`)) {
      return;
    }
    try {
      await api.toggleStudentStatus(student._id, nextStatus);
      loadData();
    } catch (err) {
      alert('Failed to update status: ' + err.message);
    }
  };

  const handleDelete = async (student) => {
    if (!window.confirm(`Permanently delete student ${student.name} (${student.studentId})? This action cannot be undone.`)) {
      return;
    }
    try {
      await api.deleteStudent(student._id);
      loadData();
    } catch (err) {
      alert('Failed to delete student: ' + err.message);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header and Add Student CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
            Student Management
          </h2>
          <p className="text-xs text-gray-400">
            View profiles, assign batches, manage memberships and track individual attendance.
          </p>
        </div>

        <button
          onClick={handleOpenRegister}
          className="px-4 py-2.5 rounded-xl bg-samurai-600 hover:bg-samurai-700 text-white font-bold text-sm shadow-lg shadow-samurai-600/30 flex items-center gap-2 transition-all self-start sm:self-auto"
        >
          <UserPlus className="w-4 h-4" />
          Register New Student
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-dojo-850 border border-gray-200 dark:border-gray-800 shadow-sm space-y-3">
        <form onSubmit={handleSearchSubmit} className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-3 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by student name, ID (e.g. SAM-2026-001), phone, or email..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-dojo-900 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-samurai-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Martial Art Filter */}
            <select
              value={selectedArt}
              onChange={(e) => setSelectedArt(e.target.value)}
              className="px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-dojo-900 text-gray-900 dark:text-gray-100 text-xs font-bold focus:outline-none"
            >
              <option value="">All Martial Arts</option>
              <option value="Karate">Karate</option>
              <option value="Kung Fu">Kung Fu (Kungfu)</option>
              <option value="Kickboxing">Kickboxing</option>
              <option value="Muay Thai">Muay Thai</option>
              <option value="Brazilian Jiu-Jitsu (BJJ)">BJJ</option>
              <option value="Taekwondo">Taekwondo</option>
              <option value="Judo">Judo</option>
              <option value="Boxing">Boxing</option>
              <option value="MMA">MMA</option>
            </select>

            {/* Batch Filter */}
            <select
              value={selectedBatch}
              onChange={(e) => setSelectedBatch(e.target.value)}
              className="px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-dojo-900 text-gray-900 dark:text-gray-100 text-xs font-medium focus:outline-none"
            >
              <option value="">All Batches</option>
              {batches.map(b => (
                <option key={b._id} value={b._id}>{b.name}</option>
              ))}
            </select>

            {/* Status Filter */}
            <select
              value={selectedStatus}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedStatus(val);
                if (val) {
                  setSearchParams(prev => {
                    const next = new URLSearchParams(prev);
                    next.set('status', val);
                    return next;
                  });
                } else {
                  setSearchParams(prev => {
                    const next = new URLSearchParams(prev);
                    next.delete('status');
                    return next;
                  });
                }
              }}
              className="px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-dojo-900 text-gray-900 dark:text-gray-100 text-xs font-medium focus:outline-none"
            >
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="non-active">Non-Active (Expired)</option>
            </select>

            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-gray-900 dark:bg-gray-800 hover:bg-gray-800 dark:hover:bg-gray-700 text-white text-xs font-bold transition-all"
            >
              Filter
            </button>
          </div>
        </form>
      </div>

      {/* Students Data Table */}
      <div className="bg-white dark:bg-dojo-850 border border-gray-200 dark:border-gray-800 rounded-3xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-800 text-[11px] uppercase font-bold text-gray-400 bg-gray-50/50 dark:bg-dojo-900/50">
                <th className="py-3.5 px-4">Student</th>
                <th className="py-3.5 px-4">Student ID</th>
                <th className="py-3.5 px-4">Branch & Batch</th>
                <th className="py-3.5 px-4">Membership Plan</th>
                <th className="py-3.5 px-4">Expiry Date</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800/60 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400">
                    <div className="w-8 h-8 border-3 border-samurai-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    Loading students directory...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400">
                    No students found matching your filters.
                  </td>
                </tr>
              ) : (
                students.map((st) => {
                  const mem = st.currentMembership;
                  return (
                    <tr
                      key={st._id}
                      className="hover:bg-gray-50/80 dark:hover:bg-dojo-800/40 transition-colors"
                    >
                      {/* Name & Photo */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-samurai-600/10 text-samurai-600 border border-samurai-600/20 flex items-center justify-center font-bold text-sm overflow-hidden flex-shrink-0">
                            {st.photo ? (
                              <img src={st.photo} alt="" className="w-full h-full object-cover" />
                            ) : (
                              st.name?.charAt(0) || 'S'
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <Link
                                to={`/students/${st._id}`}
                                className="font-bold text-gray-900 dark:text-white hover:text-samurai-600 dark:hover:text-samurai-400 transition-colors block"
                              >
                                {st.name}
                              </Link>
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-samurai-500/10 text-samurai-600 dark:text-samurai-400 border border-samurai-500/20">
                                {st.art || 'Karate'}
                              </span>
                            </div>
                            <div className="text-xs text-gray-400 flex items-center gap-2 mt-0.5">
                              <span className="flex items-center gap-1">
                                <Phone className="w-3 h-3" />
                                {st.phone}
                              </span>
                              {st.email && (
                                <span className="hidden sm:inline text-gray-400">• {st.email}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Student ID & Admission Date */}
                      <td className="py-3.5 px-4">
                        <p className="font-mono text-xs font-bold text-gray-700 dark:text-gray-300">
                          {st.studentId}
                        </p>
                        <p className="text-[10px] text-gray-400">
                          Adm: {st.joiningDate ? new Date(st.joiningDate).toLocaleDateString() : 'N/A'}
                        </p>
                      </td>

                      {/* Branch & Batch */}
                      <td className="py-3.5 px-4">
                        <p className="text-xs font-semibold text-gray-900 dark:text-white">
                          {st.branch?.name || 'Unassigned Branch'}
                        </p>
                        <p className="text-[11px] text-gray-400">
                          {st.batch?.name || 'No Batch'}
                        </p>
                      </td>

                      {/* Membership Package */}
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1 font-medium text-xs text-gray-900 dark:text-white">
                          <Award className="w-3.5 h-3.5 text-gold-500" />
                          {mem ? mem.packageName : (st.currentPackage?.name || 'None')}
                        </span>
                        {mem?.classLimit && (
                          <span className="block text-[10px] text-gray-400">
                            Limit: {mem.attendedClasses}/{mem.classLimit} classes
                          </span>
                        )}
                      </td>

                      {/* Expiry Date */}
                      <td className="py-3.5 px-4">
                        {mem ? (
                          <div>
                            <p className="text-xs font-bold text-gray-900 dark:text-white font-mono">
                              {new Date(mem.expiryDate).toLocaleDateString()}
                            </p>
                            <p className="text-[10px] text-gray-400">
                              Renews: {new Date(mem.nextRenewalDate).toLocaleDateString()}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400">No active plan</span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        <StatusBadge status={st.status} size="sm" />
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            to={`/students/${st._id}`}
                            title="View Complete Profile & History"
                            className="p-1.5 rounded-lg text-gray-400 hover:text-samurai-600 hover:bg-samurai-500/10 transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                          </Link>

                          <button
                            onClick={() => handleOpenEdit(st)}
                            title="Edit Student Info"
                            className="p-1.5 rounded-lg text-gray-400 hover:text-blue-500 hover:bg-blue-500/10 transition-colors"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>

                          <button
                            onClick={() => handleToggleStatus(st)}
                            title={st.status === 'active' ? 'Deactivate Student' : 'Reactivate Student'}
                            className={`p-1.5 rounded-lg transition-colors ${
                              st.status === 'active'
                                ? 'text-gray-400 hover:text-amber-500 hover:bg-amber-500/10'
                                : 'text-gray-400 hover:text-emerald-500 hover:bg-emerald-500/10'
                            }`}
                          >
                            {st.status === 'active' ? (
                              <XCircle className="w-4 h-4" />
                            ) : (
                              <CheckCircle className="w-4 h-4" />
                            )}
                          </button>

                          {isAdmin && (
                            <button
                              onClick={() => handleDelete(st)}
                              title="Delete Student"
                              className="p-1.5 rounded-lg text-gray-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Registration / Edit Student Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title={editingStudent ? `Edit Student: ${editingStudent.name}` : 'Register New Student'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleFormSubmit} className="space-y-4">
          {formError && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 flex-shrink-0" />
              <p>{formError}</p>
            </div>
          )}

          <div className="space-y-4">
            {/* Student Photo (Upload Image or Live Camera) */}
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                Student Photo (Upload Image or Live Camera)
              </label>

              {/* Hidden file input */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
              />

              {isCameraActive ? (
                <div className="p-3.5 rounded-2xl bg-gray-900 border border-samurai-500/50 text-center space-y-3 animate-in fade-in">
                  <div className="relative mx-auto w-56 h-56 rounded-2xl overflow-hidden bg-black border-2 border-samurai-500 shadow-xl">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 border-2 border-dashed border-white/50 rounded-2xl pointer-events-none m-3"></div>
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={capturePhoto}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                      Capture Photo
                    </button>
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="px-3.5 py-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                      Cancel Camera
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-4 p-3 rounded-2xl bg-gray-50 dark:bg-dojo-900 border border-gray-200 dark:border-gray-800">
                  {/* Photo Avatar Preview */}
                  <div className="relative w-16 h-16 rounded-2xl bg-samurai-600/10 text-samurai-600 border border-dashed border-gray-300 dark:border-gray-700 flex items-center justify-center overflow-hidden flex-shrink-0 font-black text-xl shadow-inner">
                    {formData.photo ? (
                      <img
                        src={formData.photo}
                        alt="Preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-gray-400">
                        <ImageIcon className="w-6 h-6" />
                      </span>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-dojo-850 hover:bg-gray-100 dark:hover:bg-dojo-800 text-xs font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5 text-samurai-500" />
                        Upload Image
                      </button>

                      <button
                        type="button"
                        onClick={startCamera}
                        className="px-3 py-1.5 rounded-xl border border-samurai-500/30 bg-samurai-500/10 hover:bg-samurai-500 hover:text-white text-xs font-bold text-samurai-600 dark:text-samurai-400 flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        Live Photo
                      </button>

                      {formData.photo && (
                        <button
                          type="button"
                          onClick={removePhoto}
                          className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-rose-500 hover:bg-rose-500/10 flex items-center gap-1 transition-all cursor-pointer"
                          title="Remove photo"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-gray-400">
                      Take a photo with your webcam or upload an image file (JPG, PNG).
                    </p>
                    {cameraError && (
                      <p className="text-[11px] text-rose-500 font-medium">
                        {cameraError}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 1. Name */}
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                Student Name *
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Marcus Tanaka"
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-dojo-900 text-sm focus:ring-2 focus:ring-samurai-500 focus:outline-none"
              />
            </div>

            {/* 2. Martial Art & 3. Gender */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Martial Art *
                </label>
                <div className="space-y-1.5">
                  <select
                    value={customArtMode ? 'Other' : (STANDARD_ARTS.includes(formData.art) ? formData.art : (formData.art ? 'Other' : 'Karate'))}
                    onChange={(e) => {
                      if (e.target.value === 'Other') {
                        setCustomArtMode(true);
                        setFormData({ ...formData, art: '' });
                      } else {
                        setCustomArtMode(false);
                        setFormData({ ...formData, art: e.target.value });
                      }
                    }}
                    className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-dojo-900 text-sm focus:ring-2 focus:ring-samurai-500 focus:outline-none font-medium"
                  >
                    <option value="Karate">Karate</option>
                    <option value="Kung Fu">Kung Fu (Kungfu)</option>
                    <option value="Kickboxing">Kickboxing</option>
                    <option value="Muay Thai">Muay Thai</option>
                    <option value="Brazilian Jiu-Jitsu (BJJ)">Brazilian Jiu-Jitsu (BJJ)</option>
                    <option value="Taekwondo">Taekwondo</option>
                    <option value="Judo">Judo</option>
                    <option value="Boxing">Boxing</option>
                    <option value="MMA">MMA</option>
                    <option value="Other">Other (Custom Martial Art)...</option>
                  </select>
                  {customArtMode && (
                    <input
                      type="text"
                      required
                      autoFocus
                      value={formData.art}
                      onChange={(e) => setFormData({ ...formData, art: e.target.value })}
                      placeholder="Type custom martial art (e.g. Kungfu, Kickboxing)..."
                      className="w-full p-2.5 rounded-xl border border-samurai-500 bg-white dark:bg-dojo-900 text-sm focus:ring-2 focus:ring-samurai-500 focus:outline-none"
                    />
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Gender *
                </label>
                <select
                  value={formData.gender}
                  onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-dojo-900 text-sm focus:ring-2 focus:ring-samurai-500 focus:outline-none"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            {/* 4. Mail ID & 5. Phone Number */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Mail ID (Email)
                </label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="student@example.com"
                  className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-dojo-900 text-sm focus:ring-2 focus:ring-samurai-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="+1 (555) 000-0000"
                  className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-dojo-900 text-sm focus:ring-2 focus:ring-samurai-500 focus:outline-none"
                />
              </div>
            </div>

            {/* 6. Membership Package & Fee Customization */}
            <div className="space-y-3 p-3.5 rounded-2xl bg-gray-50/80 dark:bg-dojo-900/60 border border-gray-200 dark:border-gray-800">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300">
                    Membership Package *
                  </label>
                  {calculatedExpiry && (
                    <span className="text-[11px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold px-2 py-0.5 rounded-md border border-emerald-500/20 flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      Auto Expiry: {calculatedExpiry}
                    </span>
                  )}
                </div>
                <select
                  required
                  value={formData.packageId}
                  onChange={(e) => handlePackageChange(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-dojo-850 text-sm focus:ring-2 focus:ring-samurai-500 focus:outline-none font-medium"
                >
                  <option value="">Select Package</option>
                  {packages.map(p => (
                    <option key={p._id} value={p._id}>
                      {p.name} — {p.feeAmount} AED ({p.durationMonths ? `${p.durationMonths} Mo` : `${p.durationDays} Days`}{p.classLimit ? `, ${p.classLimit} classes` : ''})
                    </option>
                  ))}
                  <option value="custom">Customized Package (Custom Fee & Duration)...</option>
                </select>
              </div>

              {/* Customized Package Details */}
              {formData.isCustomPackage && (
                <div className="p-3 rounded-xl bg-white dark:bg-dojo-850 border border-samurai-500/30 space-y-3 animate-in fade-in">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-samurai-600 dark:text-samurai-400">
                    Customized Package Setup
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-400 mb-1">
                        Custom Package Name
                      </label>
                      <input
                        type="text"
                        value={formData.customPackageName}
                        onChange={(e) => setFormData({ ...formData, customPackageName: e.target.value })}
                        placeholder="e.g. VIP 1-Month Karate"
                        className="w-full p-2 rounded-lg border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-dojo-900 text-xs focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-400 mb-1">
                        Package Model
                      </label>
                      <select
                        value={formData.customModel}
                        onChange={(e) => setFormData({ ...formData, customModel: e.target.value })}
                        className="w-full p-2 rounded-lg border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-dojo-900 text-xs focus:outline-none font-medium"
                      >
                        <option value="monthly">Date-to-Date Monthly</option>
                        <option value="class_pack">Class Count Limit (Count Pole)</option>
                      </select>
                    </div>
                  </div>

                  {formData.customModel === 'monthly' ? (
                    <div>
                      <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-400 mb-1">
                        Duration (Months)
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="36"
                        value={formData.customDurationMonths}
                        onChange={(e) => setFormData({ ...formData, customDurationMonths: e.target.value })}
                        className="w-full p-2 rounded-lg border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-dojo-900 text-xs focus:outline-none"
                      />
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-400 mb-1">
                          Class Count Limit (Count Pole) *
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="100"
                          value={formData.customClassLimit}
                          onChange={(e) => setFormData({ ...formData, customClassLimit: e.target.value })}
                          placeholder="e.g. 10 or 20 classes"
                          className="w-full p-2 rounded-lg border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-dojo-900 text-xs focus:outline-none font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-400 mb-1">
                          Valid Months
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="12"
                          value={formData.customDurationMonths}
                          onChange={(e) => setFormData({ ...formData, customDurationMonths: e.target.value })}
                          className="w-full p-2 rounded-lg border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-dojo-900 text-xs focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Fee Change Option & Payment */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-gray-200/60 dark:border-gray-800/60">
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                    Fee Amount (AED) * <span className="text-[11px] font-normal text-samurai-600 dark:text-samurai-400">(Editable)</span>
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="any"
                    value={formData.feeAmount}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormData(prev => ({
                        ...prev,
                        feeAmount: val,
                        initialPayment: prev.initialPayment === prev.feeAmount ? val : prev.initialPayment
                      }));
                    }}
                    placeholder="Fee in AED"
                    className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-dojo-850 text-sm font-bold text-emerald-600 dark:text-emerald-400 focus:ring-2 focus:ring-samurai-500 focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300">
                      Paid Amount (AED)
                    </label>
                    {formData.feeAmount && (
                      <span className="text-[10px] font-bold text-gray-400">
                        Due: {Math.max(0, (Number(formData.feeAmount) || 0) - (Number(formData.initialPayment) || 0))} AED
                      </span>
                    )}
                  </div>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={formData.initialPayment}
                    onChange={(e) => setFormData({ ...formData, initialPayment: e.target.value })}
                    placeholder="Amount paid today"
                    className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-dojo-850 text-sm font-semibold focus:ring-2 focus:ring-samurai-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* 7. Admission Date */}
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                Admission Date *
              </label>
              <input
                type="date"
                required
                value={formData.admissionDate}
                onChange={(e) => setFormData({ ...formData, admissionDate: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-dojo-900 text-sm focus:ring-2 focus:ring-samurai-500 focus:outline-none font-medium"
              />
              <p className="text-[11px] text-gray-400 mt-1">
                Date-to-date fee renewal cycle will be automatically calculated starting from this date.
              </p>
            </div>
          </div>

          {/* Submit Actions */}
          <div className="flex justify-end gap-3 pt-3 border-t border-gray-100 dark:border-gray-800">
            <button
              type="button"
              onClick={handleCloseModal}
              className="px-4 py-2 rounded-xl text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2 rounded-xl bg-samurai-600 hover:bg-samurai-700 text-white font-bold text-sm shadow-lg shadow-samurai-600/30 transition-all"
            >
              {submitting ? 'Saving...' : editingStudent ? 'Update Student' : 'Complete Registration'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

