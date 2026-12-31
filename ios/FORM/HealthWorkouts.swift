import Foundation
import HealthKit

@MainActor
final class HealthWorkouts {
    private lazy var store = HKHealthStore()
    private let timestamp = Date.ISO8601FormatStyle(includingFractionalSeconds: true)

    enum RequestError: LocalizedError {
        case unavailable, invalidDate

        var errorDescription: String? {
            switch self {
            case .unavailable: "当前设备无法读取「健康」数据。"
            case .invalidDate: "请选择有效的训练日期。"
            }
        }
    }

    func read(date: String) async throws -> [[String: Any]] {
        guard HKHealthStore.isHealthDataAvailable() else { throw RequestError.unavailable }
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.timeZone = .current
        formatter.dateFormat = "yyyy-MM-dd"
        guard let localDate = formatter.date(from: date), formatter.string(from: localDate) == date,
              let day = formatter.calendar.dateInterval(of: .day, for: localDate) else {
            throw RequestError.invalidDate
        }

        let energy = HKQuantityType(.activeEnergyBurned)
        let heartRate = HKQuantityType(.heartRate)
        try await store.requestAuthorization(toShare: [], read: [HKObjectType.workoutType(), energy, heartRate])

        // 跨午夜的训练归入开始日，使用本地日历处理夏令时。
        let range = HKQuery.predicateForSamples(withStart: day.start, end: day.end, options: .strictStartDate)
        let query = HKSampleQueryDescriptor(
            predicates: [.workout(range)], sortDescriptors: [SortDescriptor(\HKWorkout.startDate)]
        )
        let workouts = try await query.result(for: store)
        let bpm = HKUnit.count().unitDivided(by: .minute())
        var seen = Set<UUID>()
        var sessions = [[String: Any]]()
        for workout in workouts where seen.insert(workout.uuid).inserted {
            let activity = labels(for: workout.workoutActivityType)
            let kcal = workout.statistics(for: energy)?.sumQuantity()?.doubleValue(for: .kilocalorie())
            let pulse = workout.statistics(for: heartRate)?.averageQuantity()?.doubleValue(for: bpm)
            sessions.append([
                "id": workout.uuid.uuidString,
                "name": activity.name,
                "type": activity.type,
                "start": timestamp.format(workout.startDate),
                "end": timestamp.format(workout.endDate),
                "source": source(for: workout),
                "duration": workout.duration / 60,
                "activeEnergy": (kcal as Any?) ?? NSNull(),
                "avgHeartRate": (pulse as Any?) ?? NSNull()
            ])
        }
        return sessions
    }

    private func source(for workout: HKWorkout) -> String {
        let revision = workout.sourceRevision
        if revision.productType?.hasPrefix("Watch") == true ||
            workout.device?.model == "Watch" || workout.device?.model == "Apple Watch" {
            return "Apple Watch"
        }
        return revision.source.name
    }

    private func labels(for activity: HKWorkoutActivityType) -> (name: String, type: String) {
        switch activity {
        case .soccer: ("足球", "足球")
        case .traditionalStrengthTraining: ("传统力量训练", "力量训练")
        case .functionalStrengthTraining: ("功能性力量训练", "力量训练")
        case .coreTraining: ("核心训练", "力量训练")
        case .running: ("跑步", "跑步")
        case .cycling: ("骑行", "骑行")
        case .swimming: ("游泳", "游泳")
        case .highIntensityIntervalTraining: ("高强度间歇训练", "间歇训练")
        case .walking: ("步行", "步行")
        case .flexibility: ("柔韧性训练", "灵活性训练")
        case .yoga: ("瑜伽", "灵活性训练")
        case .pilates: ("普拉提", "其他")
        case .hiking: ("徒步", "其他")
        case .cooldown: ("放松整理", "其他")
        case .rowing: ("划船", "其他")
        case .crossTraining: ("交叉训练", "其他")
        case .mixedCardio: ("混合有氧训练", "其他")
        case .elliptical: ("椭圆机", "其他")
        case .stairClimbing: ("爬楼梯", "其他")
        case .jumpRope: ("跳绳", "其他")
        case .basketball: ("篮球", "其他")
        case .badminton: ("羽毛球", "其他")
        case .tennis: ("网球", "其他")
        case .tableTennis: ("乒乓球", "其他")
        case .boxing: ("拳击", "其他")
        default: ("其他训练", "其他")
        }
    }
}
