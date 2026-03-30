module.exports = {
  sessions: [],
  users: [
    {
      id: "user-demo-001",
      email: "hire-me@anshumat.org",
      password: "HireMe@2025!",
      mobile: "+91 98765 43210",
      otpCode: "2025",
      name: "Aarav Sharma",
      dob: "2001-09-14",
      city: "Bengaluru",
      isFirstTimeApplicant: true,
    },
  ],
  applications: [
    {
      id: "PS-2026-1042",
      userId: "user-demo-001",
      status: "draft",
      submittedAt: null,
      lastSavedAt: null,
      completion: 18,
      onboarding: {
        fullName: "Aarav Sharma",
        dob: "2001-09-14",
        city: "Bengaluru",
        passportType: "Fresh Passport",
        timeEstimate: "18-22 minutes",
        keyDocs: ["Aadhaar card", "Birth proof", "Address proof"],
      },
      form: {
        personal: {
          firstName: "Aarav",
          lastName: "Sharma",
          gender: "",
          placeOfBirth: "",
          nationality: "Indian",
        },
        contact: {
          email: "hire-me@anshumat.org",
          mobile: "+91 98765 43210",
          addressLine1: "",
          addressLine2: "",
          city: "Bengaluru",
          postalCode: "",
          state: "Karnataka",
        },
        travel: {
          passportBooklet: "36 pages",
          applicationReason: "First passport for studies",
          policeVerificationCity: "Bengaluru",
          urgency: "Within 30 days",
        },
        emergency: {
          contactName: "",
          relationship: "",
          phone: "",
        },
      },
      documents: [
        {
          id: "doc-aadhaar",
          label: "Identity proof",
          description: "Aadhaar card, voter ID, or school ID",
          required: true,
          uploaded: false,
          fileName: "",
          note: "Use a clear image where name and number are readable.",
        },
        {
          id: "doc-birth",
          label: "Date of birth proof",
          description: "Birth certificate, PAN, or school leaving certificate",
          required: true,
          uploaded: false,
          fileName: "",
          note: "The name should match the application exactly.",
        },
        {
          id: "doc-address",
          label: "Current address proof",
          description: "Bank statement, utility bill, or rental agreement",
          required: true,
          uploaded: false,
          fileName: "",
          note: "The address should match your current residence.",
        },
        {
          id: "doc-photo",
          label: "Recent photo",
          description: "Passport-size photo in a light background",
          required: false,
          uploaded: false,
          fileName: "",
          note: "Optional for online draft, helpful for appointment day.",
        },
      ],
      appointment: {
        city: "Bengaluru",
        office: "",
        date: "",
        time: "",
        confirmationId: "",
      },
      confirmation: {
        applicationId: "PS-2026-1042",
        receiptSentTo: "hire-me@anshumat.org",
      },
      activity: [
        {
          id: "seed-activity-001",
          type: "application-created",
          message: "Draft application created.",
          meta: {},
          createdAt: "2026-03-30T12:30:00.000Z",
        },
      ],
    },
  ],
  slots: {
    Bengaluru: [
      {
        id: "blr-koramangala",
        office: "Koramangala Passport Seva Kendra",
        address: "80 Feet Road, Koramangala 4th Block",
        slots: [
          { date: "2026-04-02", time: "09:30 AM" },
          { date: "2026-04-02", time: "11:00 AM" },
          { date: "2026-04-03", time: "02:00 PM" },
        ],
      },
      {
        id: "blr-lalbagh",
        office: "Lalbagh Passport Seva Kendra",
        address: "Mavalli Road, South Bengaluru",
        slots: [
          { date: "2026-04-04", time: "10:30 AM" },
          { date: "2026-04-04", time: "03:30 PM" },
        ],
      },
    ],
    Delhi: [
      {
        id: "del-rkpuram",
        office: "RK Puram Passport Seva Kendra",
        address: "Sector 1, RK Puram",
        slots: [
          { date: "2026-04-03", time: "09:00 AM" },
          { date: "2026-04-05", time: "01:30 PM" },
        ],
      },
    ],
    Mumbai: [
      {
        id: "mum-bkc",
        office: "BKC Passport Seva Kendra",
        address: "Bandra Kurla Complex",
        slots: [
          { date: "2026-04-03", time: "10:15 AM" },
          { date: "2026-04-06", time: "01:00 PM" },
        ],
      },
    ],
  },
};
