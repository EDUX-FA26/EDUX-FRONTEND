import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, BarChart3, Building2, PieChart } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import './SchoolDashboardCharts.css';

const semesterMetrics = [
  { key: 'class_count', label: ['Lớp học', 'Classes'], tone: 'orange' },
  { key: 'student_count', label: ['Sinh viên', 'Students'], tone: 'blue' },
  { key: 'assignment_count', label: ['Bài tập', 'Assignments'], tone: 'purple' },
];
const gradeNames = {
  'Xuất sắc (8.5 - 10)': 'Excellent (8.5–10)',
  'Giỏi (7.0 - 8.4)': 'Good (7.0–8.4)',
  'Khá (5.5 - 6.9)': 'Fair (5.5–6.9)',
  'TB / Yếu (< 5.5)': 'Needs improvement (< 5.5)',
};

function count(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
}
const share = (value, total) => total > 0 ? Math.min(1, count(value) / total) : 0;

function ChartCard({ id, icon: Icon, tone, title, description, action, children }) {
  return (
    <section className="school-chart" aria-labelledby={id}>
      <header className="school-chart__header">
        <span className="school-chart__icon" data-tone={tone}><Icon size={19} aria-hidden="true" /></span>
        <div className="school-chart__heading">
          <h2 id={id}>{title}</h2>
          <p>{description}</p>
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

function ChartOptions({ label, options, value, onChange }) {
  return (
    <div className="school-chart__options" role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.key} type="button" aria-pressed={value === option.key} onClick={() => onChange(option.key)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

function Track({ value, tone }) {
  return (
    <div className="school-chart__track" aria-hidden="true">
      <span data-tone={tone} style={{ width: (value * 100) + '%' }} />
    </div>
  );
}

function BarRow({ label, code, value, max, tone, format }) {
  return (
    <li className="school-chart__bar-row">
      <div className="school-chart__line">
        <span className="school-chart__name">{label}{code && <small className="school-chart__code">{code}</small>}</span>
        <strong className="school-chart__value">{format(value)}</strong>
      </div>
      <Track value={share(value, max)} tone={tone} />
    </li>
  );
}

function ChartScale({ label, max, format }) {
  return (
    <div className="school-chart__scale">
      <p className="school-chart__caption">{label}</p>
      {max > 0 && (
        <div className="school-chart__ticks" aria-hidden="true">
          <span>{format(0)}</span>
          {max >= 2 && max % 2 === 0 && <span>{format(max / 2)}</span>}
          <span>{format(max)}</span>
        </div>
      )}
    </div>
  );
}

function SemesterColumns({ terms, metric, max, format, unit }) {
  const step = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(max, 1) / 4)));
  const ceiling = Math.max(4, Math.ceil(max / (4 * step)) * 4 * step);
  return (
    <div className="school-chart__plot" role="region" aria-label={unit} tabIndex={0}>
      <div className="school-chart__plot-inner" style={{ minWidth: terms.length * 68 + 48 }}>
        <ol className="school-chart__y-axis" aria-hidden="true">
          {[ceiling, ceiling / 2, 0].map(tick => <li key={tick}>{format(tick)}</li>)}
        </ol>
        <ul className="school-chart__columns" style={{ '--term-columns': terms.length }}>
          {terms.map(term => {
            const value = count(term[metric.key]);
            const label = term.semester_code || term.semester_name;
            return (
              <li key={label} title={term.semester_name || label}>
                <div className="school-chart__column-area">
                  <div data-tone={metric.tone} className="school-chart__column" style={{ height: `${share(value, ceiling) * 100}%` }}>
                    <strong>{format(value)}</strong>
                  </div>
                </div>
                <span className="school-chart__term-code">{label}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function EmptyChart({ children, loading }) {
  return <p className="school-chart__empty" role={loading ? 'status' : undefined}>{children}</p>;
}

export default function SchoolDashboardCharts({ reports, loading, members }) {
  const { lang } = useLanguage();
  const en = lang === 'en';
  const copy = (vi, english) => en ? english : vi;
  const [semesterKey, setSemesterKey] = useState('class_count');
  const [academicView, setAcademicView] = useState('grades');
  const locale = en ? 'en-US' : 'vi-VN';
  const number = new Intl.NumberFormat(locale);
  const decimal = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const score = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const percentage = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });
  const format = (value) => number.format(value);
  const loadingText = copy('Đang tải số liệu…', 'Loading data…');

  const semesters = [...(reports?.classesBySemester ?? [])].sort((a, b) =>
    (Date.parse(a.semester_start_date) || 0) - (Date.parse(b.semester_start_date) || 0));
  const metric = semesterMetrics.find(({ key }) => key === semesterKey);
  const unit = copy(...metric.label);
  const semesterMax = Math.max(0, ...semesters.map((term) => count(term[semesterKey])));
  const semesterAverage = semesters.length ? semesters.reduce((sum, term) => sum + count(term[semesterKey]), 0) / semesters.length : 0;

  const roles = [
    { key: 'student', label: copy('Sinh viên', 'Students'), value: count(members.students), tone: 'orange' },
    { key: 'lecturer', label: copy('Giảng viên', 'Lecturers'), value: count(members.lecturers), tone: 'blue' },
    { key: 'admin', label: copy('Quản trị viên', 'Administrators'), value: count(members.admins), tone: 'purple' },
  ];
  const knownRoles = roles.reduce((sum, role) => sum + role.value, 0);
  const memberTotal = Math.max(count(members.total), knownRoles);
  if (memberTotal > knownRoles) {
    roles.push({ key: 'other', label: copy('Vai trò khác', 'Other roles'), value: memberTotal - knownRoles, tone: 'gray' });
  }
  let offset = 0;
  const slices = roles.filter((role) => role.value > 0).map((role) => {
    const start = offset;
    offset += (role.value / memberTotal) * 100;
    return 'var(--chart-' + role.tone + ') ' + start + '% ' + offset + '%';
  });
  const activeRate = share(members.active, members.total);

  const departments = reports?.subjectsByDepartment ?? [];
  const deptMax = Math.max(0, ...departments.flatMap((dept) => [count(dept.subject_count), count(dept.class_count)]));
  const bands = reports?.gradeDistribution ?? [];
  const gradeMax = Math.max(0, ...bands.map((band) => count(band.count)));
  const totalGrades = bands.reduce((sum, band) => sum + count(band.count), 0);
  const avgGrade = reports?.avgGradeScore;
  const gradedSubmissions = count(reports?.gradedSubmissions);
  const pendingSubmissions = count(reports?.ungradedSubmissions);
  const totalSubmissions = count(reports?.totalSubmissions);
  const gradingRate = share(gradedSubmissions, totalSubmissions);
  const submissionRows = [
    { key: 'on-time', label: copy('Nộp đúng hạn', 'On time'), value: count(reports?.onTimeSubmissions), tone: 'teal' },
    { key: 'late', label: copy('Nộp trễ hạn', 'Late'), value: count(reports?.lateSubmissions), tone: 'purple' },
  ];

  return (
    <div className="school-charts">
      <div className="school-charts__grid">
        <ChartCard id="school-chart-semester" icon={BarChart3} tone="orange"
          title={copy('Quy mô theo học kỳ', 'Academic activity by semester')}
          description={copy('So sánh lớp học, sinh viên và bài tập giữa các học kỳ.', 'Compare classes, students and assignments across semesters.')}>
          <ChartOptions label={copy('Chỉ số học kỳ', 'Semester metric')} value={semesterKey} onChange={setSemesterKey}
            options={semesterMetrics.map((item) => ({ key: item.key, label: copy(...item.label) }))} />
          {loading || !semesters.length ? (
            <EmptyChart loading={loading}>{loading ? loadingText : copy('Chưa có số liệu theo học kỳ.', 'No semester data yet.')}</EmptyChart>
          ) : (
            <>
              <SemesterColumns terms={semesters} metric={metric} max={semesterMax} format={format} unit={unit} />
              <dl className="school-chart__summary">
                <div><dt>{copy('Học kỳ hiển thị', 'Semesters shown')}</dt><dd>{format(semesters.length)}</dd></div>
                <div><dt>{copy('Cao nhất', 'Highest')}</dt><dd>{format(semesterMax)}</dd></div>
                <div><dt>{copy('Trung bình', 'Average')}</dt><dd>{decimal.format(semesterAverage)}</dd></div>
              </dl>
            </>
          )}
        </ChartCard>

        <ChartCard id="school-chart-members" icon={PieChart} tone="blue"
          title={copy('Cơ cấu thành viên', 'Member breakdown')}
          description={copy('Số lượng và tỷ lệ theo vai trò.', 'Counts and shares by school role.')}>
          {loading || memberTotal === 0 ? (
            <EmptyChart loading={loading}>{loading ? loadingText : copy('Chưa có dữ liệu thành viên.', 'No member data yet.')}</EmptyChart>
          ) : (
            <>
              <div className="school-chart__composition">
                <div className="school-chart__ring" style={{ backgroundImage: 'conic-gradient(' + slices.join(', ') + ')' }}>
                  <div className="school-chart__ring-center">
                    <strong className="school-chart__total">{format(memberTotal)}</strong>
                    <p className="school-chart__caption">{copy('Thành viên', 'Members')}</p>
                  </div>
                </div>
                <ul className="school-chart__legend">
                  {roles.map(role => (
                    <li key={role.key} className="school-chart__line">
                      <span className="school-chart__legend-key"><i data-tone={role.tone} aria-hidden="true" />{role.label}</span>
                      <span className="school-chart__value"><strong>{format(role.value)}</strong><small>{percentage.format(share(role.value, memberTotal))}</small></span>
                    </li>
                  ))}
                </ul>
              </div>
              {members.active != null && (
                <div className="school-chart__inset">
                  <div className="school-chart__line">
                    <span>{copy('Tài khoản hoạt động', 'Active accounts')}</span>
                    <strong className="school-chart__value">{percentage.format(activeRate)}</strong>
                  </div>
                  <Track value={activeRate} tone="teal" />
                </div>
              )}
            </>
          )}
        </ChartCard>

        <ChartCard id="school-chart-departments" icon={Building2} tone="purple"
          title={copy('Đào tạo theo khoa', 'Teaching by department')}
          description={copy('So sánh số môn và số lớp trên cùng thang đo.', 'Compare subjects and classes on the same scale.')}
          action={<Link className="school-chart__link" to="/admin/subjects">{copy('Xem môn học', 'View subjects')}<ArrowRight size={15} aria-hidden="true" /></Link>}>
          {loading || !departments.length ? (
            <EmptyChart loading={loading}>{loading ? loadingText : copy('Chưa có số liệu theo khoa.', 'No department data yet.')}</EmptyChart>
          ) : (
            <>
              <ChartScale label={copy('Số môn và số lớp', 'Number of subjects and classes')} max={deptMax} format={format} />
              <ul className="school-chart__series school-chart__departments">
                {departments.map((dept) => (
                  <li key={dept.department_code}>
                    <h3 className="school-chart__name">{dept.department_name || dept.department_code}
                      {dept.department_name && <small className="school-chart__code">{dept.department_code}</small>}
                    </h3>
                    <ul className="school-chart__series school-chart__paired">
                      <BarRow label={copy('Môn học', 'Subjects')} value={count(dept.subject_count)} max={deptMax} tone="purple" format={format} />
                      <BarRow label={copy('Lớp học', 'Classes')} value={count(dept.class_count)} max={deptMax} tone="orange" format={format} />
                    </ul>
                  </li>
                ))}
              </ul>
            </>
          )}
        </ChartCard>

        <ChartCard id="school-chart-academic" icon={Award} tone="teal"
          title={copy('Kết quả học tập', 'Academic performance')}
          description={copy('Phổ điểm, thời hạn nộp và tiến độ chấm bài.', 'Grade distribution, submission timing and grading progress.')}>
          <ChartOptions label={copy('Dữ liệu học tập', 'Academic data')} value={academicView} onChange={setAcademicView}
            options={[{ key: 'grades', label: copy('Phổ điểm', 'Grades') }, { key: 'submissions', label: copy('Nộp bài', 'Submissions') }]} />
          {academicView === 'grades' ? (
            loading || gradeMax === 0 ? (
              <EmptyChart loading={loading}>{loading ? loadingText : copy('Chưa có điểm để hiển thị.', 'No grades to display yet.')}</EmptyChart>
            ) : (
              <>
                <dl className="school-chart__summary school-chart__summary--above">
                  <div>
                    <dt>{copy('Điểm trung bình', 'Average grade')}</dt>
                    <dd>{avgGrade != null && Number.isFinite(Number(avgGrade)) ? score.format(Number(avgGrade)) + ' / 10' : '—'}</dd>
                  </div>
                  <div><dt>{copy('Tổng lượt chấm', 'Total grades')}</dt><dd>{format(totalGrades)}</dd></div>
                </dl>
                <ChartScale label={copy('Số lượt chấm theo khoảng điểm', 'Grade counts by band')} max={gradeMax} format={format} />
                <ul className="school-chart__series">
                  {bands.map((band) => (
                    <BarRow key={band.band} label={en ? (gradeNames[band.band] ?? band.band) : band.band}
                      value={count(band.count)} max={gradeMax} tone="teal" format={format} />
                  ))}
                </ul>
              </>
            )
          ) : loading || !totalSubmissions ? (
            <EmptyChart loading={loading}>{loading ? loadingText : copy('Chưa có bài nộp.', 'No submissions yet.')}</EmptyChart>
          ) : (
            <>
              <p className="school-chart__caption">{copy('Tỷ lệ trên tổng số bài nộp', 'Share of all submissions')}</p>
              <ul className="school-chart__series">
                {submissionRows.map((row) => (
                  <li key={row.key} className="school-chart__bar-row">
                    <div className="school-chart__line">
                      <span>{row.label}</span>
                      <span className="school-chart__value"><strong>{format(row.value)}</strong><small>{percentage.format(share(row.value, totalSubmissions))}</small></span>
                    </div>
                    <Track value={share(row.value, totalSubmissions)} tone={row.tone} />
                  </li>
                ))}
              </ul>
              <div className="school-chart__inset">
                <div className="school-chart__line">
                  <span>{copy('Tiến độ chấm bài', 'Grading progress')}</span>
                  <strong className="school-chart__value">{percentage.format(gradingRate)}</strong>
                </div>
                <Track value={gradingRate} tone="blue" />
                <dl className="school-chart__grading-counts">
                  <div><dt>{copy('Đã chấm', 'Graded')}</dt><dd>{format(gradedSubmissions)}</dd></div>
                  <div><dt>{copy('Chờ chấm', 'Pending')}</dt><dd>{format(pendingSubmissions)}</dd></div>
                </dl>
              </div>
              <dl className="school-chart__summary">
                <div><dt>{copy('Bài tập', 'Assignments')}</dt><dd>{format(count(reports?.totalAssignments))}</dd></div>
                <div><dt>{copy('Bài nộp', 'Submissions')}</dt><dd>{format(totalSubmissions)}</dd></div>
              </dl>
            </>
          )}
        </ChartCard>
      </div>
    </div>
  );
}
