import { useState } from "react";
import { FiDollarSign, FiTrash2 } from "react-icons/fi";
import { useData } from "../lib/store";
import {
  calculatePaidFeeShares,
  currentStudentLevel,
  idOf,
  isAdmin,
  levelFee,
  nameOf,
} from "../lib/model";
import {
  Badge,
  Button,
  Card,
  Empty,
  Field,
  PageTitle,
  SelectField,
  Stat,
} from "../components/ui";

const money = (value) =>
  `${new Intl.NumberFormat().format(Number(value) || 0)} AFN`;

export function AdminFinance() {
  const { data, mutate } = useData();
  const [type, setType] = useState("payment");
  const [studentId, setStudentId] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [error, setError] = useState("");
  const selectedStudent = data.students.find(
    (student) => String(idOf(student)) === studentId,
  );
  const selectedFee = selectedStudent
    ? levelFee(data.levels, currentStudentLevel(selectedStudent, data.classes))
    : 0;
  const payments = data.finance.filter((item) => item.type === "payment");
  const incomes = data.finance.filter((item) => item.type === "income");
  const feeShares = calculatePaidFeeShares(
    data.students,
    data.classes,
    data.levels,
    data.teachers,
  );
  const feeTeachers = data.teachers.filter((teacher) => !isAdmin(teacher));

  function addRecord(e) {
    e.preventDefault();
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0)
      return setError("Enter an amount greater than zero.");
    if (type === "payment" && !selectedStudent)
      return setError("Select the student who made this payment.");
    if (type === "income" && !description.trim())
      return setError("Enter a description for this income.");
    const record = {
      id: `fin${Date.now().toString(36)}`,
      type,
      amount: value,
      date,
      description:
        type === "payment"
          ? `Student payment${description.trim() ? ` — ${description.trim()}` : ""}`
          : description.trim(),
      ...(type === "payment" ? { studentId } : {}),
    };
    mutate(
      "finance",
      (list) => [record, ...list],
      `Record ${type}: ${record.description}`,
    );
    setAmount("");
    setDescription("");
    setError("");
  }

  function removeRecord(record) {
    if (!window.confirm(`Remove this ${record.type} record?`)) return;
    mutate(
      "finance",
      (list) => list.filter((item) => item.id !== record.id),
      `Remove finance record: ${record.description}`,
    );
  }

  return (
    <>
      <PageTitle
        title="Finance"
        sub="Student payments and other income. Currency: AFN."
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Stat
          icon={FiDollarSign}
          label="Student payments"
          value={money(
            payments.reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
          )}
        />
        <Stat
          icon={FiDollarSign}
          label="Other income"
          value={money(
            incomes.reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
          )}
        />
        <Stat
          icon={FiDollarSign}
          label="Calculated teacher fee shares"
          value={money(feeShares.teacherTotal)}
        />
      </div>
      <PageTitle
        title="Paid-fee distribution"
        sub="Based on each paid student's latest assigned class and that level's fee; 70% to its teacher and the remainder to the office."
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Stat
          icon={FiDollarSign}
          label="Paid fees (latest classes)"
          value={money(feeShares.totalPaidFees)}
        />
        <Stat
          icon={FiDollarSign}
          label="Teacher share (70%)"
          value={money(feeShares.teacherTotal)}
        />
        <Stat
          icon={FiDollarSign}
          label="Admin share (30%)"
          value={money(feeShares.adminShare)}
        />
      </div>
      <Card className="mb-5">
        <h2 className="mb-3 font-bold">Teacher fee shares</h2>
        {!feeTeachers.length ? (
          <Empty text="No teachers are registered." />
        ) : (
          <div className="space-y-2">
            {feeTeachers.map((teacher) => {
              const share = feeShares.teacherShares[String(idOf(teacher))] || {
                amount: 0,
                feeBase: 0,
                students: 0,
              };
              return (
                <div
                  key={idOf(teacher)}
                  className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-2 last:border-0 dark:border-slate-800"
                >
                  <span className="min-w-32 flex-1 font-semibold">
                    {nameOf(teacher)}
                  </span>
                  <span className="text-sm text-slate-500">
                    {share.students} paid student
                    {share.students === 1 ? "" : "s"} · fee base{" "}
                    {money(share.feeBase)}
                  </span>
                  <span className="font-bold">{money(share.amount)}</span>
                </div>
              );
            })}
          </div>
        )}
        <p className="mt-3 text-xs text-slate-500">
          For every included paid fee, 70% is allocated to the teacher assigned
          to the student's latest class and 30% to admin. The teacher portion
          for classes without an assigned teacher is shown below as unassigned.
          Students without a resolvable latest class are excluded because their
          level fee cannot be determined.
        </p>
        {feeShares.unassignedTeacherShare > 0 && (
          <p className="mt-2 text-sm font-medium text-amber-700 dark:text-amber-300">
            Teacher share awaiting class assignment:{" "}
            {money(feeShares.unassignedTeacherShare)}
          </p>
        )}
      </Card>
      <Card className="mb-5">
        <form onSubmit={addRecord} className="grid gap-3 sm:grid-cols-2">
          <SelectField
            label="Record type"
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setError("");
            }}
          >
            <option value="payment">Student payment</option>
            <option value="income">Other income</option>
          </SelectField>
          {type === "payment" ? (
            <SelectField
              label="Student"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
            >
              <option value="">Select a student</option>
              {data.students.map((student) => (
                <option key={idOf(student)} value={idOf(student)}>
                  {nameOf(student)}
                </option>
              ))}
            </SelectField>
          ) : (
            <Field
              label="Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Registration income"
            />
          )}
          {type === "payment" && (
            <Field
              label="Note (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Monthly fee"
            />
          )}
          <Field
            label="Amount (AFN)"
            type="number"
            min="0.01"
            step="any"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <Field
            label="Date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          {type === "payment" && selectedStudent && (
            <p className="text-sm text-slate-500 sm:col-span-2">
              English level fee: {money(selectedFee)}
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm text-red-600 sm:col-span-2">
              {error}
            </p>
          )}
          <div className="sm:col-span-2">
            <Button>
              {type === "payment" ? "Record payment" : "Record income"}
            </Button>
          </div>
        </form>
      </Card>
      <PageTitle
        title="All income records"
        sub={`${data.finance.length} records`}
      />
      {!data.finance.length ? (
        <Empty text="No payments or income have been recorded." />
      ) : (
        <div className="space-y-2">
          {data.finance.map((record) => {
            const student = data.students.find(
              (item) => String(idOf(item)) === String(record.studentId),
            );
            return (
              <Card key={record.id} className="flex items-center gap-3 !p-3">
                <Badge tone={record.type === "payment" ? "green" : "slate"}>
                  {record.type === "payment" ? "Payment" : "Income"}
                </Badge>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">
                    {record.description}
                  </div>
                  <div className="text-xs text-slate-500">
                    {student ? nameOf(student) : ""}
                    {student && " · "}
                    {record.date}
                  </div>
                </div>
                <span className="whitespace-nowrap font-semibold">
                  {money(record.amount)}
                </span>
                <Button
                  type="button"
                  variant="danger"
                  aria-label="Remove record"
                  onClick={() => removeRecord(record)}
                >
                  <FiTrash2 />
                </Button>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}

export function TeacherSalary() {
  const { data, user } = useData();
  const shares = calculatePaidFeeShares(
    data.students,
    data.classes,
    data.levels,
    data.teachers,
  );
  const share = shares.teacherShares[String(idOf(user))] || {
    amount: 0,
    feeBase: 0,
    students: 0,
  };
  return (
    <>
      <PageTitle
        title="Finance"
        sub="Your share of fees from paid students in your latest assigned classes."
      />
      <Card>
        <div className="text-sm text-slate-500">{nameOf(user)}</div>
        <div className="mt-1 text-3xl font-extrabold">
          {money(share.amount)}
        </div>
        <div className="mt-2 space-y-1 text-sm text-slate-500">
          <p>
            {share.students} paid student{share.students === 1 ? "" : "s"}{" "}
            included.
          </p>
        </div>
      </Card>
    </>
  );
}
