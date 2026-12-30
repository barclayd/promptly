import Foundation
import FoundationModels

struct Ticket: Decodable {
    let topic: String
    let ticket: String
}
struct Observation: Encodable {
    let topic, ticket, variant, instruction, reply: String
}

let cases = try JSONDecoder().decode([Ticket].self, from: Data(contentsOf: URL(fileURLWithPath: "tickets.json")))
let baseline = "Write only a short customer support reply in one or two sentences."
let clarification = baseline + " Ask for one missing detail that would help resolve the issue. Never ask for payment credentials. Do not assume facts, access to systems or actions you cannot verify."
guard SystemLanguageModel.default.isAvailable else { fatalError("On-device model unavailable") }
let encoder = JSONEncoder()
encoder.outputFormatting = [.sortedKeys]
for item in cases {
    for (variant, instruction) in [("short", baseline), ("clarify", clarification)] {
        let session = LanguageModelSession(instructions: instruction)
        let response = try await session.respond(to: item.ticket, options: GenerationOptions(sampling: .greedy, maximumResponseTokens: 128))
        let row = Observation(topic: item.topic, ticket: item.ticket, variant: variant, instruction: instruction, reply: response.content)
        print(String(decoding: try encoder.encode(row), as: UTF8.self))
        fflush(stdout)
    }
}
