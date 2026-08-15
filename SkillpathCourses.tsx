import * as React from "react"
import { addPropertyControls, ControlType } from "framer"

const API_BASE = "https://syncsphere-hiv6.onrender.com"

async function getJson(url: string, signal: AbortSignal) {
    const response = await fetch(url, {
        method: "GET",
        signal,
    })

    if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`)
    }

    return response.json()
}

function isValidCountry(country: unknown) {
    return country === "IN" || country === "US"
}

function formatPrice(course: any, country: "IN" | "US") {
    if (country === "US") {
        const dollars = Number(course.priceUsdCents) / 100

        if (!Number.isFinite(dollars)) return "Price unavailable"

        return new Intl.NumberFormat("en-US", {
            style: "currency",
            currency: "USD",
        }).format(dollars)
    }

    const rupees = Number(course.pricePaise) / 100

    if (!Number.isFinite(rupees)) return "Price unavailable"

    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0,
    }).format(rupees)
}

function getCoursePrice(course: any, country: "IN" | "US") {
    const rawPrice = country === "US" ? course.priceUsdCents : course.pricePaise
    const price = Number(rawPrice)

    return Number.isFinite(price) ? price : null
}

function CourseSkeleton() {
    return (
        <div
            className="skillpath-card skillpath-skeleton-card"
            aria-hidden="true"
        >
            <div className="skillpath-skeleton-accent" />

            <div className="skillpath-skeleton-top">
                <div className="skillpath-skeleton skillpath-skeleton-category" />
                <div className="skillpath-skeleton skillpath-skeleton-badge" />
            </div>

            <div className="skillpath-skeleton-content">
                <div className="skillpath-skeleton skillpath-skeleton-title" />
                <div className="skillpath-skeleton skillpath-skeleton-title small" />

                <div className="skillpath-skeleton-description">
                    <div className="skillpath-skeleton skillpath-skeleton-line" />
                    <div className="skillpath-skeleton skillpath-skeleton-line short" />
                </div>
            </div>

            <div className="skillpath-skeleton-footer">
                <div className="skillpath-skeleton skillpath-skeleton-price" />
                <div className="skillpath-skeleton skillpath-skeleton-currency" />
            </div>
        </div>
    )
}

// @framerSupportedLayoutWidth any
// @framerSupportedLayoutHeight auto
export default function SkillpathCourses(props: {
    accentColor?: string
    showRefundableBadge?: boolean
}) {
    const { accentColor = "#D8A11D", showRefundableBadge = true } = props
    const [courses, setCourses] = React.useState<any[]>([])
    const [country, setCountry] = React.useState<"IN" | "US">("IN")
    const [status, setStatus] = React.useState<"loading" | "error" | "success">(
        "loading"
    )
    const [countryNotice, setCountryNotice] = React.useState("")
    const [retryCount, setRetryCount] = React.useState(0)
    const [searchQuery, setSearchQuery] = React.useState("")
    const [priceSort, setPriceSort] = React.useState<"none" | "asc" | "desc">(
        "none"
    )

    const visibleCourses = React.useMemo(() => {
        const query = searchQuery.trim().toLowerCase()
        const filteredCourses = query
            ? courses.filter((course) =>
                  String(course.courseName || "")
                      .toLowerCase()
                      .includes(query)
              )
            : courses

        if (priceSort === "none") return filteredCourses

        return [...filteredCourses].sort((courseA, courseB) => {
            const priceA = getCoursePrice(courseA, country)
            const priceB = getCoursePrice(courseB, country)

            if (priceA === null && priceB === null) return 0
            if (priceA === null) return 1
            if (priceB === null) return -1

            return priceSort === "asc" ? priceA - priceB : priceB - priceA
        })
    }, [courses, country, priceSort, searchQuery])

    React.useEffect(() => {
        const controller = new AbortController()

        async function loadCourses() {
            setStatus("loading")
            setCountryNotice("")

            const [coursesResult, countryResult] = await Promise.allSettled([
                getJson(
                    `${API_BASE}/assignment/course-data`,
                    controller.signal
                ),
                getJson(
                    `${API_BASE}/assignment/country-code`,
                    controller.signal
                ),
            ])

            if (controller.signal.aborted) return

            if (coursesResult.status === "rejected") {
                setCourses([])
                setStatus("error")
                return
            }

            const nextCourses = Array.isArray(coursesResult.value)
                ? coursesResult.value
                : []

            setCourses(nextCourses)

            if (
                countryResult.status === "fulfilled" &&
                isValidCountry(countryResult.value?.country_code)
            ) {
                setCountry(countryResult.value.country_code)
            } else {
                setCountry("IN")
                setCountryNotice(
                    "Showing INR pricing by default because local pricing is unavailable."
                )
            }

            setStatus("success")
        }

        loadCourses().catch(() => {
            if (controller.signal.aborted) return

            setCourses([])
            setStatus("error")
        })

        return () => controller.abort()
    }, [retryCount])

    return (
        <section className="skillpath-courses-wrap">
            <style>{componentStyles}</style>

            {status === "loading" && (
                <div className="skillpath-grid" aria-label="Loading courses">
                    {Array.from({ length: 6 }).map((_, index) => (
                        <CourseSkeleton key={index} />
                    ))}
                </div>
            )}

            {status === "error" && (
                <div className="skillpath-state">
                    <h3>Courses could not load</h3>
                    <p>
                        The course API is unavailable right now. Try again in a
                        moment.
                    </p>
                    <button
                        type="button"
                        onClick={() => setRetryCount((count) => count + 1)}
                        style={{ backgroundColor: accentColor }}
                    >
                        Retry
                    </button>
                </div>
            )}

            {status === "success" && courses.length === 0 && (
                <div className="skillpath-state">
                    <h3>No courses available</h3>
                    <p>Please check back soon for new Skillpath courses.</p>
                </div>
            )}

            {status === "success" && courses.length > 0 && (
                <>
                    {countryNotice && (
                        <p className="skillpath-notice">{countryNotice}</p>
                    )}

                    <div className="skillpath-controls">
                        <input
                            type="search"
                            placeholder="Search courses"
                            value={searchQuery}
                            onChange={(event) =>
                                setSearchQuery(event.target.value)
                            }
                            aria-label="Search courses by title"
                        />

                        <select
                            value={priceSort}
                            onChange={(event) =>
                                setPriceSort(
                                    event.target.value as
                                        | "none"
                                        | "asc"
                                        | "desc"
                                )
                            }
                            aria-label="Sort courses by price"
                        >
                            <option value="none">Sort by price</option>
                            <option value="asc">Price: Low to High</option>
                            <option value="desc">Price: High to Low</option>
                        </select>
                    </div>

                    {visibleCourses.length === 0 && searchQuery.trim() ? (
                        <div className="skillpath-state">
                            <h3>No search results found</h3>
                            <p>Try another course title.</p>
                        </div>
                    ) : (
                        <div className="skillpath-grid">
                            {visibleCourses.map((course, index) => (
                                <article
                                    className="skillpath-card"
                                    key={
                                        course.courseCode ||
                                        course.mangoId ||
                                        index
                                    }
                                >
                                    <div className="skillpath-card-top">
                                        <span className="skillpath-category">
                                            {course.mainCategory || "Course"}
                                        </span>

                                        {showRefundableBadge &&
                                            course.refundable === true && (
                                                <span
                                                    className="skillpath-badge"
                                                    style={{
                                                        backgroundColor:
                                                            accentColor,
                                                    }}
                                                >
                                                    Refundable
                                                </span>
                                            )}
                                    </div>

                                    <h3>
                                        {course.courseName || "Untitled course"}
                                    </h3>

                                    <p className="skillpath-description">
                                        {course.description ||
                                            "Course details will be available soon."}
                                    </p>

                                    <div className="skillpath-card-bottom">
                                        <strong>
                                            {formatPrice(course, country)}
                                        </strong>
                                        <span>
                                            {country === "IN" ? "INR" : "USD"}
                                        </span>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </>
            )}
        </section>
    )
}

addPropertyControls(SkillpathCourses, {
    accentColor: {
        type: ControlType.Color,
        title: "Accent",
        defaultValue: "#D8A11D",
    },
    showRefundableBadge: {
        type: ControlType.Boolean,
        title: "Refund Badge",
        enabledTitle: "Show",
        disabledTitle: "Hide",
        defaultValue: true,
    },
})

const componentStyles = `
.skillpath-courses-wrap {
    width: 100%;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    color: #171411;
}

.skillpath-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 20px;
    width: 100%;
}

.skillpath-controls {
    display: flex;
    gap: 12px;
    margin: 0 0 20px;
    width: 100%;
}

.skillpath-controls input,
.skillpath-controls select {
    min-height: 44px;
    border: 1px solid rgba(23, 20, 17, 0.16);
    border-radius: 8px;
    background: #fffdf7;
    color: #171411;
    font: inherit;
    font-size: 15px;
    outline: none;
    padding: 0 14px;
}

.skillpath-controls input {
    flex: 1;
    min-width: 0;
}

.skillpath-controls select {
    flex: 0 0 190px;
    cursor: pointer;
}

.skillpath-card {
    min-height: 300px;
    padding: 24px;
    border: 1px solid rgba(23, 20, 17, 0.12);
    border-radius: 8px;
    background: #fffdf7;
    box-shadow: 0 14px 40px rgba(42, 31, 19, 0.06);
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    box-sizing: border-box;
}

.skillpath-card-top,
.skillpath-card-bottom {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
}

.skillpath-category {
    color: #7a5a17;
    font-size: 13px;
    font-weight: 700;
    line-height: 1;
    text-transform: uppercase;
}

.skillpath-badge {
    border-radius: 999px;
    color: #171411;
    font-size: 12px;
    font-weight: 800;
    line-height: 1;
    padding: 8px 10px;
    white-space: nowrap;
}

.skillpath-card h3 {
    margin: 22px 0 10px;
    color: #171411;
    font-size: 24px;
    font-weight: 800;
    line-height: 1.1;
    letter-spacing: 0;
}

.skillpath-description {
    min-height: 48px;
    margin: 0;
    color: rgba(23, 20, 17, 0.72);
    display: -webkit-box;
    font-size: 15px;
    line-height: 1.6;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
}

.skillpath-card-bottom {
    border-top: 1px solid rgba(23, 20, 17, 0.1);
    margin-top: 24px;
    padding-top: 18px;
}

.skillpath-card-bottom strong {
    color: #171411;
    font-size: 24px;
    font-weight: 900;
    line-height: 1;
}

.skillpath-card-bottom span {
    color: rgba(23, 20, 17, 0.5);
    font-size: 13px;
    font-weight: 700;
}

.skillpath-notice {
    margin: 0 0 16px;
    color: rgba(23, 20, 17, 0.68);
    font-size: 14px;
    line-height: 1.5;
}

.skillpath-state {
    min-height: 260px;
    border: 1px solid rgba(23, 20, 17, 0.12);
    border-radius: 8px;
    background: #fffdf7;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 32px;
    text-align: center;
}

.skillpath-state h3 {
    margin: 0 0 8px;
    color: #171411;
    font-size: 24px;
    font-weight: 800;
    letter-spacing: 0;
}

.skillpath-state p {
    max-width: 420px;
    margin: 0;
    color: rgba(23, 20, 17, 0.68);
    font-size: 15px;
    line-height: 1.6;
}

.skillpath-state button {
    border: 0;
    border-radius: 8px;
    color: #171411;
    cursor: pointer;
    font-size: 15px;
    font-weight: 800;
    margin-top: 20px;
    padding: 12px 18px;
}

.skillpath-skeleton-card {
    position: relative;
    overflow: hidden;
    justify-content: space-between;
    background:
        radial-gradient(circle at 100% 0%, rgba(216, 161, 29, 0.1), transparent 32%),
        #fffdf7;
}

.skillpath-skeleton {
    background: linear-gradient(90deg, #e5dccd 0%, #f8f0e2 45%, #e5dccd 90%);
    background-size: 400% 100%;
    border-radius: 8px;
    animation: skillpathShimmer 1.35s ease-in-out infinite;
}

.skillpath-skeleton-accent {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 4px;
    background: rgba(216, 161, 29, 0.55);
}

.skillpath-skeleton-top,
.skillpath-skeleton-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
}

.skillpath-skeleton-content {
    flex: 1;
    padding: 34px 0 0;
}

.skillpath-skeleton-description {
    margin-top: 24px;
}

.skillpath-skeleton-category {
    width: 44%;
    max-width: 170px;
    height: 26px;
}

.skillpath-skeleton-badge {
    width: 96px;
    height: 28px;
    border-radius: 999px;
}

.skillpath-skeleton-title {
    width: 92%;
    height: 34px;
}

.skillpath-skeleton-title.small {
    width: 68%;
    height: 34px;
    margin-top: 12px;
}

.skillpath-skeleton-line {
    width: 100%;
    height: 18px;
}

.skillpath-skeleton-line.short {
    width: 82%;
    margin-top: 12px;
}

.skillpath-skeleton-footer {
    border-top: 1px solid rgba(23, 20, 17, 0.08);
    margin-top: 28px;
    padding-top: 20px;
}

.skillpath-skeleton-price {
    width: 50%;
    max-width: 132px;
    height: 32px;
}

.skillpath-skeleton-currency {
    width: 54px;
    height: 20px;
}

@keyframes skillpathShimmer {
    0% {
        background-position: 100% 0;
    }
    100% {
        background-position: 0 0;
    }
}

@media (max-width: 991px) {
    .skillpath-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

@media (max-width: 640px) {
    .skillpath-controls {
        flex-direction: column;
    }

    .skillpath-controls select {
        flex-basis: auto;
    }

    .skillpath-grid {
        grid-template-columns: 1fr;
        gap: 16px;
    }

    .skillpath-card {
        min-height: 280px;
        padding: 20px;
    }

    .skillpath-card h3,
    .skillpath-card-bottom strong,
    .skillpath-state h3 {
        font-size: 22px;
    }
}
.skillpath-card.skillpath-skeleton-card {
    height: 250px;
    min-height: 250px;
}
`
